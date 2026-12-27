# shellcheck shell=bash
# Общее для скриптов deploy/. Сам по себе не запускается — подключается через source.
# Пути можно подменить переменными SHK_* — так скрипты проверяются на стенде, не трогая систему.
# shellcheck disable=SC2034

SHK_ROOT=${SHK_ROOT:-/srv/shinteka}
SHK_ENV=${SHK_ENV:-/etc/shinteka/site.env}
SHK_BACKUPS=${SHK_BACKUPS:-/var/backups/shinteka}
SHK_LOCKS=${SHK_LOCKS:-/run/lock}
SHK_USER=${SHK_USER:-shinteka}
SHK_HOME=${SHK_HOME:-/var/lib/shinteka}

REPO=$SHK_ROOT/repo             # копия репозитория (root): отсюда берутся код и эти скрипты
RELEASES=$SHK_ROOT/releases     # собранные версии сайта
CURRENT=$SHK_ROOT/current       # ссылка на работающую версию
SHARED=$SHK_ROOT/shared         # data/ и content/ — живут отдельно от версий
STATE=$SHK_ROOT/state           # служебное: базовые статьи, предыдущая версия
SERVICE=shinteka
PORT=${SHK_PORT:-3000}
TRIAL_PORT=${SHK_TRIAL_PORT:-3100}
LOG=${SHK_LOG:-/var/log/shinteka-deploy.log}

# Экран может пропасть (оборвался SSH) — запись в журнал при этом продолжается, скрипт не падает.
say() { printf '%s %s\n' "$(date '+%F %T')" "$*" >>"$LOG" 2>/dev/null || true; printf '%s\n' "$*" 2>/dev/null || true; }
die() { say "ОШИБКА: $*"; exit 1; }
need_root() { [ "$(id -u)" -eq 0 ] || { echo "Запустите через sudo: sudo bash $0" >&2; exit 1; }; }

# Значение переменной из файла окружения. Файл НЕ выполняется (source): systemd читает его по своим правилам.
env_get() {
  local v
  v=$(grep -E "^$1=" "$SHK_ENV" 2>/dev/null | tail -n1 || true)
  v=${v#*=}
  v=${v%$'\r'}
  case $v in
    \"*\") v=${v#\"}; v=${v%\"} ;;
    \'*\') v=${v#\'}; v=${v%\'} ;;
  esac
  printf '%s' "$v"
}

# Проверка файла окружения: ловит то, что иначе ломает сайт молча.
check_env() {
  local bad=0 k v line url
  err() { say "  ✗ $*"; bad=1; }
  [ -f "$SHK_ENV" ] || die "нет файла $SHK_ENV — сначала setup-server.sh"
  [ "$(stat -c %a "$SHK_ENV")" = 600 ] || err "права на $SHK_ENV должны быть 600: sudo chmod 600 $SHK_ENV"
  if grep -q $'\r' "$SHK_ENV"; then err "в файле окружения концы строк Windows — исправить: sudo sed -i 's/\\r\$//' $SHK_ENV"; fi
  # systemd не понимает комментарий в конце строки: он стал бы частью значения
  line=$(grep -nE '^[A-Z_0-9]+=.*[[:space:]]#' "$SHK_ENV" | cut -d: -f1 | tr '\n' ' ' || true)
  [ -z "$line" ] || err "комментарий после значения, строки: $line— перенесите его на отдельную строку"
  line=$(grep -nvE '^[[:space:]]*(#|;|$)|^[A-Za-z_][A-Za-z_0-9]*=' "$SHK_ENV" | cut -d: -f1 | tr '\n' ' ' || true)
  [ -z "$line" ] || err "непонятные строки (нужно ИМЯ=значение, без пробелов вокруг =): $line"
  # файл важнее настроек сервиса, поэтому эти имена в нём недопустимы
  for k in NODE_ENV PORT HOSTNAME TRUST_PROXY SHINTEKA_DATA_DIR SHINTEKA_CONTENT_DIR NEXT_DIST_DIR; do
    if grep -qE "^$k=" "$SHK_ENV"; then err "$k задаёт сервис (systemd) — уберите из файла"; fi
  done
  # пустое значение здесь не то же самое, что отсутствие строки: Number("") = 0 выключает обмен с Tires Sync
  if grep -qE '^TS_SYNC_MINUTES=["'\'']*$' "$SHK_ENV"; then err "TS_SYNC_MINUTES пустая — обмен с Tires Sync выключится; закомментируйте строку"; fi
  url=$(env_get NEXT_PUBLIC_SITE_URL)
  [[ $url =~ ^https://[a-z0-9.-]+$ ]] || err "NEXT_PUBLIC_SITE_URL: нужен адрес вида https://shinteka.ru, без / в конце"
  v=$(env_get ADMIN_SECRET); [ ${#v} -ge 32 ] || err "ADMIN_SECRET: от 32 символов, иначе вход в админку закрыт"
  v=$(env_get REVALIDATE_SECRET); [ ${#v} -ge 32 ] || err "REVALIDATE_SECRET: от 32 символов, нужен для сброса кеша после обновления"
  v=$(env_get ADMIN_PASSWORD)
  if [ ${#v} -lt 10 ] && [ ! -f "$SHARED/data/admin-auth.json" ]; then err "ADMIN_PASSWORD: от 10 символов"; fi
  case $(env_get CATALOG_SOURCE) in
    ts) if [ -z "$(env_get TS_API_URL)" ] || [ -z "$(env_get TS_API_KEY)" ]; then err "CATALOG_SOURCE=ts, но пусто TS_API_URL или TS_API_KEY"; fi ;;
    demo) say "  ! CATALOG_SOURCE=demo: на сайте будут выдуманные демо-шины, для покупателей так нельзя" ;;
    *) err "CATALOG_SOURCE: ts (настоящий каталог) или demo" ;;
  esac
  [ -n "$(env_get IMAGE_HOSTS)" ] || say "  ! IMAGE_HOSTS пусто: сайт не сможет скачать фото шин с сервера поставщика"
  if [ "$(env_get SITE_CLOSED)" = 1 ]; then say "  ! SITE_CLOSED=1: сайт закрыт от поисковиков"; fi
  if [ "$(env_get TS_ORDERS_LIVE)" = 1 ]; then say "  ! TS_ORDERS_LIVE=1: заказы уходят в Tires Sync как настоящие"; fi
  [ "$bad" -eq 0 ] || die "исправьте $SHK_ENV и запустите снова"
}

# Ждать ответа 200 от приложения: wait_http URL СЕКУНД
wait_http() {
  local i
  for ((i = 0; i < $2; i++)); do
    if [ "$(curl -s --noproxy '*' -o /dev/null -m 5 -w '%{http_code}' "$1" || true)" = 200 ]; then return 0; fi
    sleep 1
  done
  return 1
}

# Атомарно направить ссылку current на версию
point_current() { ln -sfn "$1" "$CURRENT.new" && mv -T "$CURRENT.new" "$CURRENT"; }

# Полный путь работающей версии (пусто — ещё нет)
current_release() { readlink -f "$CURRENT" 2>/dev/null | grep -F "$RELEASES/" || true; }

# Сброс кеша страниц: собранные страницы сделаны по снимку данных и могли отстать на минуты сборки.
# Секрет передаётся через stdin, чтобы его не было видно в списке процессов.
revalidate() {
  local code
  code=$(printf 'header = "x-revalidate-token: %s"\n' "$(env_get REVALIDATE_SECRET)" |
    curl -s --noproxy '*' -m 20 -o /dev/null -w '%{http_code}' -X POST -K - "http://127.0.0.1:$PORT/api/revalidate/" || true)
  [ "$code" = 200 ] || say "  ! кеш страниц не сброшен (ответ $code) — страницы обновятся сами в течение часа"
}

# Блокировки: одно обновление за раз; одна операция с data/ и content/ за раз.
lock_deploy() { exec 9>"$SHK_LOCKS/shinteka-deploy.lock"; flock -n 9 || die "уже идёт другое обновление или восстановление"; }
lock_data() { exec 8>"$SHK_LOCKS/shinteka-data.lock"; flock -w 300 8 || die "данные заняты другой операцией дольше 5 минут"; }
