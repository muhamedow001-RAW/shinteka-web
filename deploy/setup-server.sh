#!/usr/bin/env bash
# Первичная настройка сервера Ubuntu 24.04. Запуск от root: bash setup-server.sh ИМЯ
#   ИМЯ — ваш пользователь для входа вместо root, латиницей (например boss)
# Повторный запуск безопасен: готовое не ломает, файл с паролями не перезаписывает.
#   sudo bash setup-server.sh --units   только обновить службы systemd
#   sudo bash setup-server.sh --ssh     запретить вход root и вход по паролю (когда вход по ключу уже проверен)
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"
need_root
NODE_MAJOR=26 # Active LTS, поддержка до 04.2029; на этой же ветке сайт собирается у владельца

step() { printf '\n== %s\n' "$*"; }

install_units() {
  install -m 644 "$HERE"/systemd/shinteka.service "$HERE"/systemd/shinteka-backup.service "$HERE"/systemd/shinteka-backup.timer /etc/systemd/system/
  systemctl daemon-reload
  systemctl enable --quiet "$SERVICE"
  systemctl enable --quiet --now shinteka-backup.timer
}

case ${1:-} in
  --units)
    install_units
    if [ -n "$(current_release)" ]; then
      systemctl restart "$SERVICE"
      wait_http "http://127.0.0.1:$PORT/" 60 || die "сайт не ответил после перезапуска: sudo journalctl -u $SERVICE -n 100"
    fi
    echo "Службы обновлены"
    exit 0
    ;;
  --ssh)
    user=${SUDO_USER:-}
    if [ -z "$user" ] || [ "$user" = root ]; then die "войдите на сервер своим пользователем (не root) и запустите через sudo"; fi
    home=$(getent passwd "$user" | cut -d: -f6)
    [ -s "$home/.ssh/authorized_keys" ] || die "у пользователя $user нет ключа SSH — вы бы потеряли доступ к серверу"
    # Файл 00- читается раньше остальных, а у sshd действует первое найденное значение
    printf 'PermitRootLogin no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\n' >/etc/ssh/sshd_config.d/00-shinteka.conf
    mkdir -p /run/sshd
    if ! sshd -t; then rm -f /etc/ssh/sshd_config.d/00-shinteka.conf; die "настройка SSH не принята, оставлена прежняя"; fi
    systemctl try-reload-or-restart ssh
    echo "Готово: вход только по ключу. НЕ закрывайте это окно, пока не проверите вход из нового окна."
    exit 0
    ;;
esac

ADMIN=${1:-}
[[ $ADMIN =~ ^[a-z][a-z0-9-]{1,30}$ ]] || die "укажите имя пользователя латиницей: bash $0 boss"
if [ "$ADMIN" = root ] || [ "$ADMIN" = "$SHK_USER" ]; then die "это имя занято, выберите другое"; fi
[ "$HERE" = "$REPO/deploy" ] || die "код должен лежать в $REPO (README, шаг 3)"
# shellcheck source=/dev/null
. /etc/os-release
[ "${VERSION_ID:-}" = 24.04 ] || die "нужна Ubuntu 24.04, а здесь ${PRETTY_NAME:-неизвестная система}: более старый nginx не примет настройку сайта"

step "Обновления системы и программы"
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a
apt-get update
apt-get -y upgrade
apt-get -y install nginx certbot ufw unattended-upgrades git curl gnupg ca-certificates rsync openssl openssh-server

step "Node.js $NODE_MAJOR"
# Официальный репозиторий NodeSource; подпись пакетов проверяет apt по этому ключу
if [ ! -s /usr/share/keyrings/nodesource.gpg ]; then
  curl -fsSL --retry 3 https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/nodesource.gpg
  chmod 644 /usr/share/keyrings/nodesource.gpg
fi
cat >/etc/apt/sources.list.d/nodesource.sources <<APT
Types: deb
URIs: https://deb.nodesource.com/node_$NODE_MAJOR.x
Suites: nodistro
Components: main
Architectures: $(dpkg --print-architecture)
Signed-By: /usr/share/keyrings/nodesource.gpg
APT
apt-get update
apt-get -y install nodejs
[[ $(node -v) == v$NODE_MAJOR.* ]] || die "установился Node $(node -v), нужен $NODE_MAJOR"

step "Пользователи"
if ! id "$ADMIN" >/dev/null 2>&1; then adduser --disabled-password --gecos '' "$ADMIN"; fi
usermod -aG sudo,adm "$ADMIN"
if [ -s /root/.ssh/authorized_keys ]; then
  home=$(getent passwd "$ADMIN" | cut -d: -f6)
  install -d -m 700 -o "$ADMIN" -g "$ADMIN" "$home/.ssh"
  touch "$home/.ssh/authorized_keys"
  sort -u /root/.ssh/authorized_keys "$home/.ssh/authorized_keys" >"$home/.ssh/authorized_keys.new"
  install -m 600 -o "$ADMIN" -g "$ADMIN" "$home/.ssh/authorized_keys.new" "$home/.ssh/authorized_keys"
  rm -f "$home/.ssh/authorized_keys.new"
fi
# от этого имени работает сайт: войти под ним нельзя, прав администратора нет
if ! id "$SHK_USER" >/dev/null 2>&1; then
  useradd --system --user-group --create-home --home-dir "$SHK_HOME" --shell /usr/sbin/nologin "$SHK_USER"
fi

step "Папки"
install -d -m 755 "$SHK_ROOT" "$RELEASES" /etc/shinteka
install -d -m 750 -o "$SHK_USER" -g "$SHK_USER" "$SHARED" "$SHARED/data" "$SHARED/content"
install -d -m 700 "$STATE" "$SHK_BACKUPS"

step "Время, подкачка, журналы"
timedatectl set-timezone Europe/Moscow
if [ -z "$(swapon --show --noheadings)" ]; then
  # Сборка сайта ненадолго занимает 2–3 ГБ памяти: подкачка не даёт ей упасть
  fallocate -l 4G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=4096 status=none
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi
echo 'vm.swappiness=10' >/etc/sysctl.d/60-shinteka.conf
sysctl -q -p /etc/sysctl.d/60-shinteka.conf
install -d /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=500M\n' >/etc/systemd/journald.conf.d/60-shinteka.conf
systemctl restart systemd-journald
cat >/etc/logrotate.d/shinteka <<'ROT'
/var/log/shinteka-deploy.log {
  size 5M
  rotate 3
  compress
  missingok
  notifempty
}
ROT

step "Автообновления безопасности"
cat >/etc/apt/apt.conf.d/20auto-upgrades <<'APT'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT
cat >/etc/apt/apt.conf.d/52shinteka-unattended <<'APT'
// Обновления ядра начинают действовать после перезагрузки: ночью, сайт недоступен 1–2 минуты
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:30";
APT
systemctl enable --quiet --now unattended-upgrades

step "Файл с настройками и паролями сайта"
if [ ! -f "$SHK_ENV" ]; then
  install -m 600 -o root -g root "$HERE/site.env.example" "$SHK_ENV"
  # Два внутренних ключа человеку знать не нужно — создаём случайные, на экран не выводим
  for k in ADMIN_SECRET REVALIDATE_SECRET; do
    v=$(openssl rand -hex 32)
    printf '%s\n' "s/^$k=\$/$k=$v/" | sed -i -f - "$SHK_ENV"
  done
  # ключ форм сайта: Next.js ждёт ровно 32 байта в base64
  v=$(openssl rand -base64 32)
  printf '%s\n' "s|^NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=\$|NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=$v|" | sed -i -f - "$SHK_ENV"
  unset v
  echo "Создан $SHK_ENV — его нужно заполнить (README, шаг 5)"
else
  echo "$SHK_ENV уже есть, не трогаю"
fi
chown root:root "$SHK_ENV"
chmod 600 "$SHK_ENV"

step "Службы"
install_units
install -d -m 700 -o www-data -g root /var/cache/nginx
install -d -m 755 /var/www/letsencrypt

step "Брандмауэр"
# Порт SSH берём из настройки sshd и из текущего подключения: если хостер поставил не 22, доступ не потеряется
mkdir -p /run/sshd
ssh_ports=$({ sshd -T 2>/dev/null | awk '$1 == "port" {print $2}'; awk '{print $4}' <<<"${SSH_CONNECTION:-}"; } | grep -E '^[0-9]+$' | sort -u || true)
ufw default deny incoming >/dev/null
ufw default allow outgoing >/dev/null
for p in ${ssh_ports:-22} 80 443; do ufw allow "$p/tcp" >/dev/null; done
ufw --force enable
ufw status

step "Пароль для $ADMIN"
if [ "$(passwd -S "$ADMIN" | awk '{print $2}')" != P ]; then
  echo "Придумайте пароль: он нужен для команд sudo. При вводе символы не показываются."
  passwd "$ADMIN" || echo "! Пароль не задан. Задайте: passwd $ADMIN"
fi

echo
echo "Сервер готов. Дальше заходите как $ADMIN: ssh $ADMIN@АДРЕС_СЕРВЕРА"
[ -s "$(getent passwd "$ADMIN" | cut -d: -f6)/.ssh/authorized_keys" ] || echo "! Ключа SSH нет, вход пока по паролю — README, шаг 2"
