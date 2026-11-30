# SEO-агент Шинтеки

Кодовый конвейер (workflow), а не свободный агент. Один прогон:

1. **Тема** — сначала запросы из `input/queries.csv` (выгрузка Яндекс Вебмастера / Search Console: показы ≥ 10, позиция ниже 5, статьи под запрос ещё нет), затем план `topics.json` (40 тем, по приоритету). Тема пропускается, если её slug или ключ уже есть в `app/content/articles.json` (в любом статусе).
2. **Статья** — Claude API (`@anthropic-ai/sdk`, модель `claude-opus-5-5`, adaptive thinking, `effort: high`, структурированный вывод по zod-схеме блоков, стриминг + `finalMessage()`, `max_tokens` 64000, серверный фолбэк `fallbacks: "default"`). Перед чтением ответа проверяется `stop_reason` (`refusal`, `max_tokens`).
3. **Автопроверки** (`src/checks.ts`, без LLM): длина 4000–12000 знаков, уникальность против своих статей (5-словные шинглы, порог 0,15), запрещённые обещания и выдумки, конкуренты, бренды/размеры только из каталога, все ссылки — существующие страницы сайта, title ≤ 70, description 120–160, ≥ 2 H2, FAQ ≥ 3, ключ в H1 и title, нет HTML/markdown.
4. **Приём на сайт** — `ingestFromAgent()` из `app/lib/content.ts` пишет в `app/content/articles.json`. Статус решает сайт: не прошла проверки → `checks_failed`; прошла и автопубликация разрешена (включена в админке И одобрено ≥ 5 материалов агента) → `published`; иначе → `draft` (ждёт одобрения в `/admin/stati/`).
5. **Лог** — `runs/<дата по Москве>.json` (тема, проверки, статус, модель, токены).

## Запуск

```bash
cd seo-agent
npm ci
export ANTHROPIC_API_KEY=...        # ключ только из окружения, в код и git не класть
npm run once                        # одна статья
npm run batch -- --n 3              # три статьи подряд (максимум 10)
npm run once -- --dry-run           # без API: шаблонная статья → проверки → лог; в сайт не пишет
npm run audit                       # проверки по всем опубликованным статьям → список правок
npm run selftest                    # самопроверка конвейера (без API, на копии данных)
npx tsc --noEmit                    # типы
```

Флаги: `--no-fallback` (или `SEO_AGENT_FALLBACK=0`) — без серверного фолбэка модели. `SHINTEKA_CONTENT_DIR` — другая папка данных (по умолчанию `../app/content`).

Агент должен работать **на том же сервере, где лежит сайт** (пишет в его `app/content`). Публичные страницы подхватят новую статью в течение ~1–2 минут (кэш `cacheLife("minutes")`); действия в админке сбрасывают кэш сразу.

## Расписание на сервере (cron)

```cron
# Пн/Ср/Пт в 06:00 по Москве — одна статья; по воскресеньям — аудит
CRON_TZ=Europe/Moscow
0 6 * * 1,3,5  cd /srv/shinteka/seo-agent && set -a && . /etc/shinteka/seo-agent.env && set +a && npm run once >> /var/log/shinteka-seo.log 2>&1
0 7 * * 0      cd /srv/shinteka/seo-agent && npm run audit >> /var/log/shinteka-seo.log 2>&1
```

`/etc/shinteka/seo-agent.env` — `ANTHROPIC_API_KEY=...`, права `600`, владелец — пользователь сайта. Выгрузку запросов класть в `input/queries.csv` раз в неделю (вручную или отдельным скриптом).

## Позже: Managed Agents scheduled deployment

Когда понадобится запуск без своего сервера — завернуть конвейер в агента Claude Managed Agents и создать **scheduled deployment** (`client.beta.deployments.create`, beta `managed-agents-2026-04-01`): `schedule: { type: "cron", expression: "0 6 * * 1,3,5", timezone: "Europe/Moscow" }`, в `initial_events` — сообщение «запусти npm run once и пришли результат». Ограничение: агент в облаке не видит файлы сайта — сначала нужен HTTP-приём (`POST /api/content` с токеном) на стороне сайта, тогда `ingestFromAgent` заменяется на запрос. До этого — cron на сервере.

## GitHub Actions

Workflow здесь не создаём (это зона дорожки тестов/CI). Предлагаемый job: на push в `seo-agent/**` и `app/lib/content.ts` — `npm ci && npx tsc --noEmit && npm run selftest && npm run once -- --dry-run` в `seo-agent/` (без ключа API).
