#!/usr/bin/env bash
# Фото для обложек постов: Unsplash (лицензия unsplash.com/license — бесплатно, в том числе для бизнеса). Список — photos.txt: имя, файл, страница снимка.
# Сами файлы в git не кладём: перевыкладывать снимки отдельной подборкой лицензия не разрешает. Запуск: bash web/tools/stock/get.sh
# На сервере (sudo bash /srv/shinteka/repo/tools/stock/get.sh) кладёт их туда, где данные сайта, — в shared/data/stock.
set -eu; cd "$(dirname "$0")"
S=/srv/shinteka/shared/data; D=../../app/data/stock
if [ -d "$S" ]; then D=$S/stock; fi
mkdir -p "$D"
awk '{print $1, $2}' photos.txt | xargs -P 8 -L 1 sh -c '[ -s "'"$D"'/$0.jpg" ] || curl -sf -m 60 -o "'"$D"'/$0.jpg" "https://images.unsplash.com/photo-$1?w=1080&h=1350&fit=crop&q=85&fm=jpg"'
if [ -d "$S" ]; then chown -R shinteka:shinteka "$D"; chmod -R u=rwX,g=rX,o= "$D"; fi
ls "$D"/*.jpg | wc -l
