#!/usr/bin/env bash
# Домен, сертификат и nginx. Запускать, когда домен уже указывает на этот сервер.
#   sudo bash setup-https.sh              домен берётся из NEXT_PUBLIC_SITE_URL
# Повторный запуск безопасен; нужен, если в deploy/nginx/ что-то изменилось.
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"
need_root
check_env
URL=$(env_get NEXT_PUBLIC_SITE_URL)
DOMAIN=${URL#https://}
CONF=/etc/nginx/sites-available/shinteka
LINK=/etc/nginx/sites-enabled/shinteka
[ "$DOMAIN" = "${DOMAIN#www.}" ] || die "в NEXT_PUBLIC_SITE_URL нужен домен без www"

# Поставить файл из deploy/nginx/ с нашим доменом; при ошибке вернуть прежний
put_conf() {
  if [ -f "$CONF" ]; then cp "$CONF" "$CONF.before"; fi
  sed "s/shinteka\.ru/$DOMAIN/g" "$HERE/nginx/$1" >"$CONF"
  # на сервере без IPv6 строки listen [::] не дали бы nginx запуститься
  if [ ! -e /proc/net/if_inet6 ]; then sed -i '/listen \[::\]/d' "$CONF"; fi
  ln -sfn "$CONF" "$LINK"
  rm -f /etc/nginx/sites-enabled/default
  if ! nginx -t; then
    if [ -f "$CONF.before" ]; then mv "$CONF.before" "$CONF"; else rm -f "$CONF" "$LINK"; fi
    die "nginx не принял настройку, оставлена прежняя"
  fi
  rm -f "$CONF.before"
  systemctl enable --quiet nginx
  systemctl reload-or-restart nginx
}

install -m 644 "$HERE/nginx/shinteka-proxy.conf" /etc/nginx/snippets/shinteka-proxy.conf

if [ ! -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]; then
  echo "== Проверяю, что домен ведёт на этот сервер"
  put_conf bootstrap.conf
  token=$(openssl rand -hex 16)
  install -d /var/www/letsencrypt/.well-known/acme-challenge
  echo "$token" >"/var/www/letsencrypt/.well-known/acme-challenge/$token"
  for h in "$DOMAIN" "www.$DOMAIN"; do
    got=$(curl -s --noproxy '*' -m 15 "http://$h/.well-known/acme-challenge/$token" || true)
    [ "$got" = "$token" ] || { rm -f "/var/www/letsencrypt/.well-known/acme-challenge/$token"; die "$h не ведёт на этот сервер. Проверьте записи A у регистратора; после правки подождите до нескольких часов"; }
    echo "  $h — верно"
  done
  rm -f "/var/www/letsencrypt/.well-known/acme-challenge/$token"

  echo "== Получаю сертификат Let's Encrypt"
  # Без вопросов: SHK_CERTBOT_ARGS="-n --agree-tos --register-unsafely-without-email" (согласие с условиями даёт владелец)
  # shellcheck disable=SC2086
  [ -n "${SHK_CERTBOT_ARGS:-}" ] || echo "certbot спросит почту (для писем о проблемах с сертификатом) и согласие с условиями — отвечаете вы."
  certbot certonly --webroot -w /var/www/letsencrypt --cert-name "$DOMAIN" -d "$DOMAIN" -d "www.$DOMAIN" \
    ${SHK_CERTBOT_ARGS:-} --deploy-hook 'systemctl reload nginx'
fi

echo "== Включаю сайт"
put_conf shinteka.conf
systemctl enable --quiet --now certbot.timer
echo "== Проверяю автопродление (пробно, сертификат не меняется)"
certbot renew --dry-run --cert-name "$DOMAIN" || echo "! Автопродление не прошло пробу — разберитесь до истечения сертификата (90 дней или меньше)"
echo
echo "Готово: $URL"
echo "Проверка: bash $HERE/check.sh"
