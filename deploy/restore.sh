#!/usr/bin/env bash
# Восстановление data/ и content/ из копии (или первый перенос данных с компьютера владельца).
#   sudo bash restore.sh --list           какие копии есть
#   sudo bash restore.sh --check ФАЙЛ     проверить копию, ничего не меняя
#   sudo bash restore.sh ФАЙЛ             восстановить: спросит подтверждение, сделает копию текущего,
#                                         заменит, проверит сайт, при неудаче вернёт как было
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"
need_root
umask 027

ONLY_CHECK=''
case ${1:-} in
  --list) find "$SHK_BACKUPS" -maxdepth 1 -name 'shinteka-*.tar.gz' -printf '%TY-%Tm-%Td %TH:%TM  %s байт  %p\n' | sort -r; exit 0 ;;
  --check) ONLY_CHECK=1; shift ;;
esac
FILE=${1:-}
[ -f "$FILE" ] || die "укажите файл копии (список: sudo bash $0 --list)"

mkdir -p "$SHARED"
# рядом с shared/, чтобы замена была переименованием на том же диске
WORK=$(mktemp -d "$SHK_ROOT/.restore.XXXXXX")
trap 'rm -rf "${WORK:?}"' EXIT

# Архив — чужой ввод: пускаем только обычные файлы и папки внутри data/, content/, state/
tar -tzf "$FILE" >"$WORK/names" || die "это не архив tar.gz или он повреждён"
if grep -qE '(^/|(^|/)\.\.(/|$))' "$WORK/names" || grep -qvE '^(\./)?((data|content|state)(/.*)?|MANIFEST\.sha256)?$' "$WORK/names"; then die "в архиве лишние пути — ожидались только data/ и content/"; fi
if tar -tvzf "$FILE" | grep -qE '^[^d-]'; then die "в архиве есть ссылки или особые файлы"; fi
mkdir "$WORK/set"
tar -xzf "$FILE" -C "$WORK/set" --no-same-owner --no-same-permissions
if [ ! -d "$WORK/set/data" ] || [ ! -d "$WORK/set/content" ]; then die "в архиве должны быть обе папки: data/ и content/"; fi
if [ -f "$WORK/set/MANIFEST.sha256" ]; then
  (cd "$WORK/set" && sha256sum --quiet -c MANIFEST.sha256) || die "контрольные суммы не сошлись — копия повреждена"
  echo "  контрольные суммы сошлись"
fi
node "$HERE/check-json.mjs" "$WORK/set/data" "$WORK/set/content" </dev/null || die "в копии есть нечитаемые файлы"
echo "Копия исправна: $FILE"
[ -z "$ONLY_CHECK" ] || exit 0

echo
echo "Сейчас данные сайта будут заменены данными из копии."
echo "Заказы и заявки, поступившие ПОСЛЕ этой копии, с сайта пропадут (в Tires Sync отправленные заказы останутся)."
answer=''
read -r -p "Продолжить? Введите yes: " answer || true
[ "$answer" = yes ] || die "отменено, ничего не изменено"

lock_deploy
if [ -d "$SHARED/data" ] && [ -n "$(ls -A "$SHARED/data")" ]; then
  # Копия текущего обязательна. Код 3 — копия сделана, но в данных битый файл: это частая причина восстановления
  rc=0
  bash "$HERE/backup.sh" --tag before-restore || rc=$?
  if [ "$rc" -ne 0 ] && [ "$rc" -ne 3 ]; then die "не удалось сохранить текущие данные — ничего не изменено"; fi
fi
lock_data

find "$WORK/set" -name '*.tmp' -delete
chown -R "$SHK_USER:$SHK_USER" "$WORK/set"
chmod -R u=rwX,g=rX,o= "$WORK/set"
mkdir "$WORK/old"

swap_back() {
  local d
  systemctl stop "$SERVICE" || true
  mkdir -p "$WORK/failed"
  for d in data content; do
    if [ -d "$WORK/old/$d" ]; then
      if [ -d "$SHARED/$d" ]; then mv "$SHARED/$d" "$WORK/failed/$d"; fi
      mv "$WORK/old/$d" "$SHARED/$d"
    fi
  done
}

# обрыв SSH или Ctrl+C посреди замены не должен оставить половину данных
trap '' HUP INT TERM
systemctl stop "$SERVICE"
for d in data content; do
  if [ -d "$SHARED/$d" ]; then mv "$SHARED/$d" "$WORK/old/$d"; fi
  mv "$WORK/set/$d" "$SHARED/$d" || { swap_back; systemctl start "$SERVICE"; die "замена не удалась, прежние данные возвращены"; }
done
# фото шин и снимков для постов в копиях нет: оставляем уже скачанные (жёсткие ссылки — мгновенно и без места), чтобы не качать заново
for d in photos stock; do
  if [ -d "$WORK/old/data/$d" ] && [ ! -e "$SHARED/data/$d" ]; then cp -al "$WORK/old/data/$d" "$SHARED/data/$d" || true; fi
done

if [ -n "$(current_release)" ]; then
  systemctl start "$SERVICE" || true
  if ! wait_http "http://127.0.0.1:$PORT/" 60; then
    swap_back
    systemctl start "$SERVICE" || true
    die "сайт не запустился с данными из копии — прежние данные возвращены"
  fi
  revalidate
fi
# база для слияния статей — из той же копии, чтобы следующее обновление верно сравнило статьи с git
if [ -f "$WORK/set/state/articles-base.json" ]; then install -m 600 "$WORK/set/state/articles-base.json" "$STATE/articles-base.json"; fi
say "Данные восстановлены из $FILE"
