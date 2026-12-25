#!/usr/bin/env bash
# Обновление сайта: собрать новую версию рядом с работающей → проверить → переключить → при неудаче вернуть старую.
#
#   sudo bash update.sh                 взять последнюю версию из git (ветка main)
#   sudo bash update.sh --content-only  только новые статьи из git, без пересборки (пауза в несколько секунд)
#   sudo bash update.sh --rollback      вернуть предыдущую версию сайта
#   sudo bash update.sh --list          какие версии лежат на сервере
#   Дополнительно: --force — пересобрать, даже если версия та же; --ref <ветка|коммит>; --registry <адрес зеркала npm>
#
# data/ и content/ в версию не входят: они лежат в shared/. data/ скрипт не меняет вовсе; в content/articles.json
# новые статьи из git ВЛИВАЮТСЯ (merge-articles.mjs), и только пока сайт остановлен.
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"

MODE=full REF=main FORCE=0 REGISTRY='' SHA='' TARGET=''
KEEP=3 # сколько версий хранить: работающая + две предыдущие

while [ $# -gt 0 ]; do
  case $1 in
    --content-only) MODE=content ;;
    --rollback) MODE=rollback ;;
    --list) MODE=list ;;
    --force) FORCE=1 ;;
    --ref) REF=${2:?}; shift ;;
    --registry) REGISTRY=${2:?}; shift ;;
    --sha) SHA=${2:?}; shift ;;                     # внутреннее: код уже получен, продолжаем скриптом новой версии
    --switch) MODE=switch-${2:?}; TARGET=${3:?}; shift 2 ;; # внутреннее: переключение отдельной службой
    *) echo "Неизвестный параметр: $1 (см. начало файла $0)" >&2; exit 2 ;;
  esac
  shift
done

# --- Переключение ---------------------------------------------------------------------------------------------
# Идёт отдельной службой systemd (run_switch): если посреди переключения оборвётся SSH, оно всё равно дойдёт до конца.
# switch_site deploy|content|rollback ПАПКА_ВЕРСИИ
switch_site() {
  local kind=$1 target=$2 prev merged='' after='' fresh=''
  local live=$SHARED/content/articles.json new=$STATE/articles-new.json base=$STATE/articles-base.json
  lock_data
  prev=$(current_release)

  say "Останавливаю сайт"
  systemctl stop "$SERVICE"
  # с этого места писать в data/ и content/ некому: сайт — единственный процесс
  find "$SHARED/data" "$SHARED/content" -maxdepth 1 -name '*.tmp' -delete

  if [ "$kind" != rollback ]; then
    [ -f "$live" ] || fresh=1
    if node "$HERE/merge-articles.mjs" --base "$base" --live "$live" --new "$new" --out "$STATE/articles-merged.json" >>"$LOG" 2>&1 &&
      { [ -n "$fresh" ] || cp -p "$live" "$STATE/articles-before.json"; } &&
      install -o "$SHK_USER" -g "$SHK_USER" -m 640 "$STATE/articles-merged.json" "$live.new" &&
      mv "$live.new" "$live"; then
      merged=1
      after=$(sha256sum <"$live")
    else
      say "Статьи не слились (подробности в $LOG) — файл статей не тронут, запускаю прежнюю версию"
      [ -z "$prev" ] || systemctl start "$SERVICE"
      return 1
    fi
  fi

  point_current "$target"
  say "Запускаю версию $(basename "$target")"
  systemctl start "$SERVICE"
  if wait_http "http://127.0.0.1:$PORT/" 60 && revalidate && bash "$HERE/check.sh" --app "http://127.0.0.1:$PORT" "$(env_get NEXT_PUBLIC_SITE_URL)" >>"$LOG" 2>&1; then
    if [ -n "$merged" ]; then cp "$new" "$base.tmp" && mv "$base.tmp" "$base"; fi
    if [ -n "$prev" ] && [ "$prev" != "$target" ]; then basename "$prev" >"$STATE/previous"; fi
    say "Сайт работает: версия $(basename "$target")"
    return 0
  fi

  say "Версия не прошла проверку — возвращаю прежнюю (подробности в $LOG)"
  journalctl -u "$SERVICE" -n 40 --no-pager >>"$LOG" 2>&1
  systemctl stop "$SERVICE"
  if [ -n "$merged" ]; then
    # статьи возвращаем, только если за эту минуту их не меняли в админке. data/ не откатываем никогда: там заказы
    if [ "$(sha256sum <"$live")" != "$after" ]; then
      say "  ! статьи успели изменить в админке — оставляю их как есть"
    elif [ -n "$fresh" ]; then
      rm -f "$live"
    else
      mv "$STATE/articles-before.json" "$live"
    fi
  fi
  if [ -z "$prev" ]; then
    rm -f "$CURRENT"
    say "Прежней версии нет: сайт остановлен"
    return 1
  fi
  point_current "$prev"
  systemctl start "$SERVICE"
  if wait_http "http://127.0.0.1:$PORT/" 60; then
    say "Прежняя версия снова работает: $(basename "$prev")"
  else
    say "ВНИМАНИЕ: прежняя версия тоже не отвечает. Смотрите: sudo journalctl -u $SERVICE -n 100"
  fi
  return 1
}

if [[ $MODE == switch-* ]]; then
  need_root
  set +e # каждая ошибка обработана в самой функции: выйти посередине нельзя, иначе сайт останется выключенным
  switch_site "${MODE#switch-}" "$TARGET" >/dev/null
  exit $?
fi

run_switch() {
  local from rc=0
  from=$(wc -l <"$LOG")
  systemd-run --quiet --collect --wait --unit="shinteka-switch-$$" bash "$HERE/update.sh" --switch "$1" "$2" || rc=$?
  tail -n "+$((from + 1))" "$LOG" 2>/dev/null || true
  return "$rc"
}

# --- Подготовка -----------------------------------------------------------------------------------------------
as_site() { runuser -u "$SHK_USER" -- env -i HOME="$SHK_HOME" PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8 CI=1 NEXT_TELEMETRY_DISABLED=1 "$@"; }

# Недособранная версия помечена файлом .building внутри папки. Саму папку после сборки не переименовываем:
# Next записывает в сборку полный путь к ней.
releases() { # новые сверху
  local r
  find "$RELEASES" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort -r | while read -r r; do
    if [ ! -e "$RELEASES/$r/.building" ]; then echo "$r"; fi
  done
}

list_releases() {
  local r cur
  cur=$(current_release)
  releases | while read -r r; do
    if [ "$RELEASES/$r" = "$cur" ]; then echo "$r  <- работает"; else echo "$r"; fi
  done
}

# Удалить папку одной версии. Имя — только вида 20261223-101500-abcdef123, работающую версию не трогаем.
drop_release() {
  [[ $1 =~ ^[0-9]{8}-[0-9]{6}-[0-9a-f]{9}$ ]] || return 0
  [ "$RELEASES/$1" != "$(current_release)" ] || return 0
  rm -rf "${RELEASES:?}/${1:?}"
}

# Несекретные переменные, которые нужны сборке и пробному запуску. Токены и пароли сюда не попадают:
# пакеты npm при установке и сборке их не увидят, а пробный запуск не сможет отправить ни заказ, ни сообщение.
site_vars() {
  local k v
  VARS=(NODE_ENV=production SHINTEKA_DATA_DIR=.build/data "SHINTEKA_CONTENT_DIR=$1/app/.build/content")
  for k in NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_YMAPS_KEY CATALOG_SOURCE TS_API_URL IMAGE_HOSTS BOOKING_ONLINE B2B_CABINET_URL HTTPS_PROXY HTTP_PROXY NO_PROXY NODE_USE_ENV_PROXY; do
    v=$(env_get "$k")
    if [ -n "$v" ]; then VARS+=("$k=$v"); fi
  done
}

stop_trial() { systemctl stop shinteka-trial 2>/dev/null || true; }

build_release() {
  local dir=$1 f free v key args=()
  free=$(df --output=avail -BM "$SHK_ROOT" | tail -n1 | tr -dc 0-9)
  [ "$free" -ge 3000 ] || die "мало места на диске: $free МБ, нужно от 3000"
  say "Распаковываю код"
  git -C "$REPO" archive "$SHA" | tar -x -C "$dir"

  # Снимок данных для сборки и пробного запуска. Боевые data/ и content/ сборка не видит.
  # Заказы, заявки, очередь и пароль админки в снимок не берём — сборке они не нужны.
  mkdir -p "$dir/app/.build/data" "$dir/app/.build/content"
  for f in prices delivery home integrations legal brands season points sections models-seen landings-seen ts-catalog ts-points ts-state; do
    if [ -f "$SHARED/data/$f.json" ]; then cp "$SHARED/data/$f.json" "$dir/app/.build/data/"; fi
  done
  cp "$dir/app/content/articles.json" "$STATE/articles-new.json"
  say "Сливаю статьи (проба на копии)"
  node "$HERE/merge-articles.mjs" --base "$STATE/articles-base.json" --live "$SHARED/content/articles.json" \
    --new "$STATE/articles-new.json" --out "$dir/app/.build/content/articles.json" 2>&1 | tee -a "$LOG" || die "статьи не слились, сайт не тронут"
  cp "$SHARED/content/agent-settings.json" "$dir/app/.build/content/"
  chown -R "$SHK_USER:$SHK_USER" "$dir"
  chmod 750 "$dir"

  site_vars "$dir"
  say "Ставлю пакеты (npm ci) — обычно 1–5 минут"
  (cd "$dir/app" && as_site "${VARS[@]}" NODE_ENV=development npm ci --no-audit --no-fund ${REGISTRY:+--registry "$REGISTRY"}) >>"$LOG" 2>&1 ||
    die "npm ci не прошёл, сайт не тронут. Причина — в конце $LOG. Нет связи с registry.npmjs.org — см. README, «Если что-то пошло не так»"
  say "Собираю сайт — 2–10 минут, прежняя версия в это время работает"
  # ключ форм — один на все версии: корзина, открытая до обновления, продолжит оформлять заказ
  key=$(env_get NEXT_SERVER_ACTIONS_ENCRYPTION_KEY)
  (cd "$dir/app" && as_site "${VARS[@]}" ${key:+"NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=$key"} node node_modules/next/dist/bin/next build) >>"$LOG" 2>&1 ||
    die "сборка не прошла, сайт не тронут. Причина — в конце $LOG"

  say "Пробный запуск на порту $TRIAL_PORT (снаружи не виден, на копии данных)"
  stop_trial
  # TS_SYNC_MINUTES=0 и отсутствие ключей: второй обмен с Tires Sync не начнётся
  for v in "${VARS[@]}" TRUST_PROXY=1 "PORT=$TRIAL_PORT" TS_SYNC_MINUTES=0; do args+=("--setenv=$v"); done
  systemd-run --quiet --collect --unit=shinteka-trial --uid="$SHK_USER" --gid="$SHK_USER" --working-directory="$dir/app" \
    -p UMask=0027 "${args[@]}" "$(command -v node)" node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$TRIAL_PORT"
  if ! wait_http "http://127.0.0.1:$TRIAL_PORT/" 60 || ! bash "$HERE/check.sh" --app "http://127.0.0.1:$TRIAL_PORT" "$(env_get NEXT_PUBLIC_SITE_URL)" 2>&1 | tee -a "$LOG"; then
    journalctl -u shinteka-trial -n 40 --no-pager >>"$LOG" 2>&1 || true
    die "новая версия собралась, но не прошла проверку. Сайт не тронут, работает прежняя версия. Причина — в $LOG"
  fi
  stop_trial
  rm -rf "${dir:?}/app/.build"
}

# Убрать старые версии; у оставленных удалить кеш картинок (Next держит его внутри каждой версии)
cleanup_releases() {
  local r cur prev n=1
  cur=$(basename "$(current_release)")
  prev=$(cat "$STATE/previous" 2>/dev/null || true)
  while read -r r; do
    [ "$r" != "$cur" ] || continue
    if [ "$r" = "$prev" ] || [ "$n" -lt "$KEEP" ]; then
      n=$((n + 1))
      rm -rf "${RELEASES:?}/${r:?}/app/.next/cache"
    else
      drop_release "$r"
    fi
  done < <(releases)
}

warn_changed_configs() {
  local f
  for f in shinteka.service shinteka-backup.service shinteka-backup.timer; do
    if ! cmp -s "$HERE/systemd/$f" "/etc/systemd/system/$f"; then say "  ! настройки $f в новой версии изменились: sudo bash $REPO/deploy/setup-server.sh --units"; fi
  done
}

main() {
  need_root
  if [ "$MODE" = list ]; then list_releases; exit 0; fi
  touch "$LOG" && chmod 640 "$LOG"
  mkdir -p "$STATE" "$RELEASES"
  local prev cur id r next

  if [ "$MODE" = rollback ]; then
    lock_deploy
    prev=$(cat "$STATE/previous" 2>/dev/null || true)
    if [ -z "$prev" ] || [ ! -d "$RELEASES/$prev" ]; then die "предыдущей версии на сервере нет"; fi
    say "Возвращаю версию $prev (заказы, настройки и статьи остаются текущими)"
    run_switch rollback "$RELEASES/$prev" || exit 1
    exit 0
  fi

  if [ -z "$SHA" ]; then
    lock_deploy
    say "=== Обновление: получаю код ($REF)"
    git -C "$REPO" fetch --quiet --prune origin || die "нет связи с GitHub — сайт не тронут"
    SHA=$(git -C "$REPO" rev-parse --verify --quiet "origin/$REF^{commit}" || git -C "$REPO" rev-parse --verify --quiet "$REF^{commit}") || die "нет такой версии: $REF"
    git -C "$REPO" checkout --quiet --force --detach "$SHA"
    # дальше — скриптом из новой версии (блокировка на дескрипторе 9 сохраняется)
    next=(--sha "$SHA")
    if [ "$MODE" = content ]; then next+=(--content-only); fi
    if [ "$FORCE" = 1 ]; then next+=(--force); fi
    if [ -n "$REGISTRY" ]; then next+=(--registry "$REGISTRY"); fi
    exec bash "$REPO/deploy/update.sh" "${next[@]}"
  fi

  check_env
  cur=$(current_release)
  if [ ! -f "$SHARED/content/agent-settings.json" ]; then
    git -C "$REPO" show "$SHA:app/content/agent-settings.json" >"$STATE/agent-settings.json"
    install -o "$SHK_USER" -g "$SHK_USER" -m 640 "$STATE/agent-settings.json" "$SHARED/content/agent-settings.json"
  fi

  if [ "$MODE" = content ]; then
    [ -n "$cur" ] || die "сайт ещё не установлен — сначала обычное обновление"
    git -C "$REPO" show "$SHA:app/content/articles.json" >"$STATE/articles-new.json"
    if cmp -s "$STATE/articles-new.json" "$STATE/articles-base.json"; then say "Новых статей в git нет"; exit 0; fi
    bash "$HERE/backup.sh" --tag before-update >>"$LOG" 2>&1 || die "резервная копия не сделана — сайт не тронут, см. $LOG"
    run_switch content "$cur" || exit 1
    exit 0
  fi

  if [ "$FORCE" = 0 ] && [[ $cur == *-${SHA:0:9} ]]; then say "Уже стоит последняя версия: $(basename "$cur")"; exit 0; fi

  # остатки прошлых прерванных сборок
  while read -r r; do
    if [ -e "$RELEASES/$r/.building" ]; then drop_release "$r"; fi
  done < <(find "$RELEASES" -mindepth 1 -maxdepth 1 -type d -printf '%f\n')

  id=$(date +%Y%m%d-%H%M%S)-${SHA:0:9}
  mkdir "$RELEASES/$id"
  touch "$RELEASES/$id/.building"
  FAILED=$id
  trap 'stop_trial; [ -z "$FAILED" ] || drop_release "$FAILED"' EXIT
  build_release "$RELEASES/$id"

  if [ -n "$cur" ] || [ -n "$(ls -A "$SHARED/data")" ]; then
    say "Резервная копия перед переключением"
    bash "$HERE/backup.sh" --tag before-update >>"$LOG" 2>&1 || die "резервная копия не сделана — сайт не тронут, см. $LOG"
  fi
  rm -f "$RELEASES/$id/.building"
  # обрыв SSH посреди переключения не должен удалить уже собранную новую версию
  trap '' HUP INT TERM
  run_switch deploy "$RELEASES/$id" || exit 1
  FAILED=''
  cleanup_releases
  warn_changed_configs
  say "Готово. Проверка снаружи: bash $REPO/deploy/check.sh"
}

main "$@"
exit
