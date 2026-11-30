# Мок Tires Sync (API v1)

Мини-сервер на встроенном `node:http`, без зависимостей. Реализует контракт `app/lib/tires-sync/contract.ts`
на фиктивных данных (66 позиций — та же логика и те же id `D1001…`, что демо-каталог; 3 точки `yunona/rustaveli/yanino` = id 1/2/3).
Данные в памяти — перезапуск сбрасывает всё (rev снова 1; на сайте тогда сделать полный синк).

## Запуск
```sh
node tools/mock-ts/server.mjs
```
| env | по умолчанию | что |
|---|---|---|
| `PORT` | 4010 | порт (слушает только 127.0.0.1, `MOCK_HOST` — сменить) |
| `MOCK_TS_API_KEY` | `TS_API_KEY` или `dev-ts-key` | Bearer-ключ, который ждёт мок |
| `SITE_WEBHOOK_URL` | `http://localhost:3000/api/ts/webhook/` | куда слать вебхуки |
| `TS_WEBHOOK_SECRET` | `dev-webhook-secret` | секрет подписи TS → сайт (тот же, что у сайта) |
| `TS_SITE_WEBHOOK_SECRET` | `dev-site-secret` | секрет подписи сайт → TS (`POST /webhook`) |
| `MOCK_STAGE_MS` | 20000 | шаг таймера этапов; 0 — этапы только вручную |

API — под `/api/site/v1/*` (все ручки контракта). Идемпотентность по `Idempotency-Key` (тот же ключ + другое тело → 422),
`If-Match` на PATCH, 409 `price_changed` / `out_of_stock` / `in_work` / `version_conflict`, 202 `needs_manager`.

Таймер раз в `MOCK_STAGE_MS` двигает заказы `from_point → placed → moving → at_point → done` и подтверждает записи;
на каждое изменение — подписанный вебхук (`order.updated`, `booking.updated`), повторы 2/5/15/60 с.

## Симуляции: `POST /__mock/<команда>` (JSON-тело)
| Команда | Тело | Что делает |
|---|---|---|
| `state` (GET) | — | заказы, записи, rev, последние события |
| `price` | `{id?, price?}` | меняет цену (по умолчанию +10 %), rev+1, `catalog.changed` |
| `out-of-stock` | `{id?}` | товар кончился, rev+1, `catalog.changed` + `offer.unavailable` для открытых заказов |
| `remove` | `{id?}` | снимает позицию (попадёт в `removed[]` дельты) |
| `supplier-refuse` | `{orderId?, reason?}` | отказ поставщика → отмена, `order.cancelled` |
| `manager-change` | `{orderId?, newTotal?}` | менеджер поднял цену → `needsConfirm`, `order.updated` |
| `advance` | `{orderId?}` | следующий этап вручную |
| `fail` | `{status: 429\|500\|502\|503, count}` | следующие `count` запросов API отвечают ошибкой (`count: 0` — выкл.) |
| `resend-last` | — | повторно шлёт последнее событие с тем же id (проверка дедупликации) |
| `send-bad-signature` | — | шлёт событие с неверной подписью (сайт должен ответить 401) |
| `emit` | `{type, data}` | любое событие |

Пример: `curl -X POST localhost:4010/__mock/price -d '{"id":"D1004","price":9990}'`
