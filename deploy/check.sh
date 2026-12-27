#!/usr/bin/env bash
# Проверка сайта после выкладки. Только читает: заказов и заявок не создаёт. Код 0 — всё хорошо, 1 — есть ошибки.
#   bash check.sh [https://shinteka.ru]        снаружи: домен, сертификат, редиректы, страницы, заголовки
#                                              (можно и с компьютера владельца — в Git Bash)
#   bash check.sh --app http://127.0.0.1:3000  само приложение на сервере, мимо nginx (так зовёт update.sh)
set -uo pipefail

APP='' URL=https://shinteka.ru
if [ "${1:-}" = --app ]; then APP=${2:?укажите адрес приложения}; shift 2; fi
if [ $# -gt 0 ]; then URL=${1%/}; fi
[[ $URL =~ ^https://[A-Za-z0-9.-]+$ ]] || { echo "Нужен адрес вида https://shinteka.ru" >&2; exit 2; }
HOST=${URL#https://}
HOST=${HOST#www.}
TMP=$(mktemp -d)
trap 'rm -rf "${TMP:?}"' EXIT

ERR=0 WARN=0
ok() { echo "  ✓ $*"; }
no() { echo "  ✗ $*"; ERR=$((ERR + 1)); }
warn() { echo "  ! $*"; WARN=$((WARN + 1)); }

BASE=$URL
CURL=(curl -sS -m 30 --noproxy '*')
# В режиме --app притворяемся nginx: те же заголовки, что ставит он
if [ -n "$APP" ]; then
  BASE=${APP%/}
  CURL+=(-H "Host: $HOST" -H "X-Forwarded-Host: $HOST" -H 'X-Forwarded-Proto: https' -H 'X-Real-IP: 127.0.0.1')
fi

# get ПУТЬ [параметры curl…] → код ответа; заголовки в $TMP/h, тело в $TMP/b
get() {
  local path=$1
  shift
  : >"$TMP/h"
  : >"$TMP/b"
  "${CURL[@]}" "$@" -D "$TMP/h" -o "$TMP/b" -w '%{http_code}' "$BASE$path" 2>"$TMP/e" || true
}
head_of() { tr -d '\r' <"$TMP/h" | awk -F': ' -v n="$1" 'tolower($1) == tolower(n) {sub(/^[^:]*: */, ""); print; exit}'; }
count_of() { tr -d '\r' <"$TMP/h" | grep -ic "^$1:"; }

# page ПУТЬ НАЗВАНИЕ ЧТО_ДОЛЖНО_БЫТЬ
page() {
  local code
  code=$(get "$1")
  if [ "$code" != 200 ]; then no "$2 ($1): ответ $code $(head -c 200 "$TMP/e")"
  elif ! grep -qF -- "$3" "$TMP/b"; then no "$2 ($1): 200, но на странице нет «$3»"
  else ok "$2 ($1)"; fi
}

echo "== Страницы ($BASE)"
page / "Главная" "Шинтека"
if grep -qF "rel=\"canonical\" href=\"https://$HOST/\"" "$TMP/b"; then ok "canonical главной — https://$HOST/"; else no "canonical главной не https://$HOST/ (проверьте NEXT_PUBLIC_SITE_URL и пересоберите)"; fi
if grep -qE 'https?://(localhost|127\.0\.0\.1)' "$TMP/b"; then no "на главной есть ссылки на localhost"; fi
asset=$(grep -oE '/_next/static/[^"\\ ]+\.(css|js)' "$TMP/b" | head -n1)
page /shiny/ "Каталог" "<h1"
page /shinomontazh/ceny/ "Цены монтажа" "<h1"
page /blog/ "Блог" "<h1"
page /kontakty/ "Контакты" "<h1"
code=$(get /takoy-stranicy-net/)
if [ "$code" = 404 ]; then ok "несуществующая страница — 404"; else no "несуществующая страница отвечает $code вместо 404"; fi
code=$(get /shiny)
if [ "$code" = 308 ] && [[ $(head_of location) =~ ^(https://$HOST)?/shiny/$ ]]; then ok "/shiny → /shiny/"; else no "/shiny: ответ $code, ведёт на «$(head_of location)»"; fi

echo "== robots.txt и карта сайта"
page /robots.txt "robots.txt" "Sitemap: https://$HOST/"
if grep -qxE 'Disallow: /[[:space:]]*' <(tr -d '\r' <"$TMP/b"); then warn "robots.txt закрывает весь сайт от поиска (SITE_CLOSED=1): перед запуском очистить"; fi
sitemaps=$(tr -d '\r' <"$TMP/b" | sed -n 's/^Sitemap: *//p')
for s in $sitemaps; do
  p=${s#https://"$HOST"}
  code=$(get "$p")
  n=$(grep -o '<loc>' "$TMP/b" | wc -l)
  foreign=$(grep -oE '<loc>[^<]*' "$TMP/b" | grep -vcF "<loc>https://$HOST/")
  if [ "$code" != 200 ]; then no "$p: ответ $code"
  elif [ "$foreign" -gt 0 ]; then no "$p: $foreign адресов не на https://$HOST/"
  elif [ "$n" -eq 0 ]; then
    if [[ $p == *tires* ]]; then warn "$p: пусто — в каталоге нет шин (обмен с Tires Sync ещё не прошёл?)"; else no "$p: пусто"; fi
  else
    # одна случайная страница из карты должна открываться
    one=$(grep -oE '<loc>[^<]*' "$TMP/b" | shuf -n1)
    one=${one#<loc>https://"$HOST"}
    code=$(get "$one")
    if [ "$code" = 200 ]; then ok "$p: адресов $n, случайный открывается"; else no "$p: $one отвечает $code"; fi
  fi
done

echo "== Заголовки"
get / >/dev/null
for h in Content-Security-Policy Strict-Transport-Security X-Content-Type-Options Referrer-Policy Permissions-Policy; do
  n=$(count_of "$h")
  if [ "$n" = 1 ]; then ok "$h"; elif [ "$n" = 0 ]; then no "нет заголовка $h"; else no "$h повторяется $n раза (его ставит и nginx?)"; fi
done
if [ "$(count_of X-Powered-By)" != 0 ]; then no "X-Powered-By раскрывает, на чём сделан сайт"; fi
if [ "$(head_of X-Robots-Tag)" != "" ]; then no "главная закрыта от поиска: X-Robots-Tag: $(head_of X-Robots-Tag)"; fi
if [ -n "$asset" ]; then
  code=$(get "$asset")
  if [ "$code" = 200 ] && [[ $(head_of Cache-Control) == *immutable* ]]; then ok "статика хранится в браузере год"; else no "статика $asset: ответ $code, Cache-Control «$(head_of Cache-Control)»"; fi
else no "на главной не нашлось файлов /_next/static/"; fi

echo "== Админка"
code=$(get /admin/)
if [ "$code" = 307 ] && [[ $(head_of location) =~ ^(https://$HOST)?/admin/vhod/$ ]]; then ok "без входа отправляет на страницу входа"; else no "/admin/ без входа: ответ $code, ведёт на «$(head_of location)»"; fi
code=$(get /admin/vhod/)
if [ "$code" = 200 ] && [[ $(head_of X-Robots-Tag) == *noindex* ]]; then ok "страница входа открывается, от поиска закрыта"; else no "страница входа: ответ $code, X-Robots-Tag «$(head_of X-Robots-Tag)»"; fi

if [ -z "$APP" ]; then
  echo "== Редиректы: один переход 301 на https://$HOST"
  for from in "http://$HOST" "http://www.$HOST" "https://www.$HOST"; do
    for p in / '/shiny/zimnie/?utm_source=test'; do
      r=$(curl -sS -m 20 --noproxy '*' -o /dev/null -w '%{http_code} %{redirect_url}' "$from$p" 2>"$TMP/e" || true)
      if [ "$r" = "301 https://$HOST$p" ]; then ok "$from$p"; else no "$from$p → «$r» $(head -c 200 "$TMP/e")"; fi
    done
  done

  echo "== Сертификат и сжатие"
  # сам curl уже проверил цепочку и имя: иначе страницы выше не открылись бы
  for name in "$HOST" "www.$HOST"; do
    openssl s_client -connect "$HOST:443" -servername "$name" </dev/null 2>/dev/null | openssl x509 >"$TMP/$name.pem" 2>/dev/null
    if ! openssl x509 -in "$TMP/$name.pem" -noout -checkhost "$name" 2>/dev/null | grep -q 'does match'; then no "$name: сертификат не для этого имени или не получен"
    elif openssl x509 -in "$TMP/$name.pem" -noout -checkend $((14 * 86400)) >/dev/null; then ok "$name: действует до $(openssl x509 -in "$TMP/$name.pem" -noout -enddate | cut -d= -f2)"
    else no "$name: сертификат истекает раньше чем через 14 дней — автопродление не работает: sudo certbot renew"; fi
  done
  v=$(curl -sS -m 20 --noproxy '*' -o /dev/null -w '%{http_version}' "$URL/" 2>/dev/null || true)
  if [ "$v" = 2 ]; then ok "HTTP/2"; elif curl -V | grep -q HTTP2; then no "HTTP/2 выключен (версия $v)"; else warn "HTTP/2 не проверен: curl на этом компьютере его не умеет"; fi
  get / -H 'Accept-Encoding: gzip' >/dev/null
  if [ "$(head_of Content-Encoding)" = gzip ]; then ok "страницы сжимаются"; else no "страницы не сжимаются"; fi

  echo "== Закрыто снаружи"
  for p in /api/revalidate/ /api/ts/sync/ /admin/vhod/yarlyk/; do
    code=$(get "$p" -X POST)
    if [ "$code" = 404 ]; then ok "$p"; else no "$p отвечает $code вместо 404"; fi
  done
  if curl -s -m 5 --noproxy '*' -o /dev/null "http://$HOST:3000/"; then no "порт 3000 открыт в интернет: приложение доступно мимо nginx"; else ok "порт 3000 снаружи не отвечает"; fi

  echo "== Поисковые роботы видят ту же страницу"
  # Это проверка нашей настройки. Фильтр хостера по адресам так не поймать — нужен живой тест в Вебмастере и Search Console
  for ua in 'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)' 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'; do
    code=$(get / -A "$ua")
    if [ "$code" = 200 ] && sed 's/<body.*//' "$TMP/b" | grep -q 'rel="canonical"'; then ok "$(grep -oE 'YandexBot|Googlebot' <<<"$ua" | head -n1)"; else no "$ua: ответ $code или нет canonical в <head>"; fi
  done
fi

echo
if [ "$ERR" -gt 0 ]; then echo "ИТОГ: ошибок $ERR, предупреждений $WARN"; exit 1; fi
echo "ИТОГ: ошибок нет, предупреждений $WARN"
