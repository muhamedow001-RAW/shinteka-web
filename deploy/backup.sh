#!/usr/bin/env bash
# Резервная копия data/ (заказы, заявки, настройки, пароль админки) и content/ (статьи).
#   sudo bash backup.sh                     ежедневная копия (так её запускает таймер), хранение 14 дней
#   sudo bash backup.sh --tag before-update копия перед обновлением, хранятся 5 последних
# Каждая копия сразу проверяется: распаковывается, сверяются контрольные суммы, читаются все JSON.
# Файл окружения с паролями в копию НЕ входит — его храните отдельно (README, шаг 5).
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"
need_root
umask 077

TAG=daily
if [ "${1:-}" = --tag ]; then TAG=${2:?}; fi
[[ $TAG =~ ^[a-z-]+$ ]] || die "метка — только латинские буквы и дефис"
KEEP_DAYS=14

lock_data
[ -d "$SHARED/data" ] || die "нет папки $SHARED/data"
mkdir -p "$SHK_BACKUPS"
WORK=$(mktemp -d "$SHK_BACKUPS/.work.XXXXXX")
trap 'rm -rf "${WORK:?}"' EXIT

# Копируем при работающем сайте: каждый файл он заменяет целиком (запись во временный + переименование),
# поэтому половинчатых файлов в копии не бывает. Временные *.tmp не берём.
mkdir "$WORK/set"
# Фото шин (data/photos) не копируем: сайт скачивает их сам после обмена с Tires Sync. Снимки для постов
# (data/stock) — тоже: их скачивает tools/stock/get.sh.
rsync -a --exclude='*.tmp' --exclude='/data/photos/' --exclude='/data/stock/' "$SHARED/data" "$SHARED/content" "$WORK/set/"
if [ -f "$STATE/articles-base.json" ]; then mkdir "$WORK/set/state"; cp "$STATE/articles-base.json" "$WORK/set/state/"; fi

bad=''
node "$HERE/check-json.mjs" "$WORK/set/data" "$WORK/set/content" || bad=1
(cd "$WORK/set" && find . -type f ! -name MANIFEST.sha256 -print0 | sort -z | xargs -0 sha256sum >MANIFEST.sha256)

name=shinteka-$TAG-$(date +%Y%m%d-%H%M%S)${bad:+-BAD}.tar.gz
tar -czf "$WORK/$name" -C "$WORK/set" .
mkdir "$WORK/test"
tar -xzf "$WORK/$name" -C "$WORK/test"
(cd "$WORK/test" && sha256sum --quiet -c MANIFEST.sha256) || die "копия не прошла сверку, прежние копии не тронуты"
mv "$WORK/$name" "$SHK_BACKUPS/$name"
sync -f "$SHK_BACKUPS/$name"
echo "Копия: $SHK_BACKUPS/$name ($(du -h "$SHK_BACKUPS/$name" | cut -f1))"

# Битый файл в данных: копию оставили с пометкой BAD, старые НЕ удаляем — среди них последняя исправная.
# Код 3 — «копия есть, но данные битые»: restore.sh с ним продолжает.
if [ -n "$bad" ]; then
  say "ОШИБКА: в данных есть нечитаемый файл (список выше). Копия сохранена с пометкой BAD, старые копии не удалены"
  exit 3
fi

if [ "$TAG" = daily ]; then
  find "$SHK_BACKUPS" -maxdepth 1 -type f -name 'shinteka-*.tar.gz' ! -name 'shinteka-before-*' -mmin "+$((KEEP_DAYS * 1440 - 60))" ! -name "$name" -delete
else
  find "$SHK_BACKUPS" -maxdepth 1 -type f -name "shinteka-$TAG-*.tar.gz" -printf '%f\n' | sort -r | tail -n +6 |
    while read -r old; do rm -f "${SHK_BACKUPS:?}/${old:?}"; done
fi
