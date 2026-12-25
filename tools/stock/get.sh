#!/usr/bin/env bash
# Фото для обложек постов: Unsplash (лицензия unsplash.com/license — бесплатно, в том числе для бизнеса). Список — photos.txt: имя, файл, страница снимка.
# Сами файлы в git не кладём: перевыкладывать снимки отдельной подборкой лицензия не разрешает. Запуск: bash web/tools/stock/get.sh
set -eu; cd "$(dirname "$0")"; D=../../app/data/stock; mkdir -p "$D"
awk '{print $1, $2}' photos.txt | xargs -P 8 -L 1 sh -c '[ -s "'"$D"'/$0.jpg" ] || curl -sf -m 60 -o "'"$D"'/$0.jpg" "https://images.unsplash.com/photo-$1?w=1080&h=1350&fit=crop&q=85&fm=jpg"'
ls "$D"/*.jpg | wc -l
