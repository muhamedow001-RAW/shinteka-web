# Бот для покупателей (Telegram и Макс)

Покупатель пишет размер («205/55 R16 зима», «шипы 215 60 16») — бот отвечает моделями в наличии, ценой за шт и комплект, остатком на точках и ценой монтажа. Ещё понимает: адреса/часы, монтаж, доставка, телефон, оплата. Ответы — из каталога и прайса сайта (`lib/bot.ts`), без платного ИИ. Переписку не храним.

## Кто за что отвечает (25.12.2026)
- `@shinteka_bot` (`TELEGRAM_BOT_TOKEN`) — сообщения владельцу и посты в канал `@shinteka_spb`.
- `@shiny_spb_bot` — бот продаж, работает в панели Tires Sync («Подключения → Боты», вебхук на сервере панели): подбор, заказ в чате, «Мои заказы», статусы. На сайте только его имя (`TELEGRAM_SHOP_BOT_NAME`) — кнопка под постами канала. Вебхук этого бота с сайта не менять и `TELEGRAM_POLL` не включать.
- Свой бот сайта (`TELEGRAM_SHOP_BOT_TOKEN` + `TELEGRAM_POLL=1`, `lib/bot-poll.ts`, `lib/bot-order.ts`) — запасной, выключен. Имя и телефон он не спрашивает.

## Переменные (app/.env.local / сервер)
- `TELEGRAM_BOT_TOKEN` — бот (тот же, что шлёт уведомления владельцу) или отдельный `TELEGRAM_SHOP_BOT_TOKEN`.
- `TELEGRAM_WEBHOOK_SECRET` — случайная строка 32+ символов (A–Z, a–z, 0–9, _ -).

## На сервере (после запуска домена)
```
curl -X POST "https://api.telegram.org/bot<ТОКЕН>/setWebhook" -d "url=https://shinteka.ru/api/bot/telegram/" -d "secret_token=<СЕКРЕТ>" -d "allowed_updates=[\"message\",\"callback_query\"]"
```
Проверить: `getWebhookInfo`. Описание и команды бота — в @BotFather (/setdescription, /setcommands: start — Подобрать шины).

## Макс (dev.max.ru)
1. Создать бота: business.max.ru → Чат-боты (нужна верификация организации/ИП). Токен: ⋮ → Настройки.
2. Переменные: `MAX_BOT_TOKEN`, `MAX_WEBHOOK_SECRET` (5–256 символов: A–Z, a–z, 0–9, _ -).
3. Подписка (только HTTPS на 443, доверенный сертификат):
```
curl -X POST "https://platform-api2.max.ru/subscriptions" -H "Authorization: <ТОКЕН>" -H "Content-Type: application/json" -d '{"url":"https://shinteka.ru/api/bot/max/","update_types":["message_created","bot_started"],"secret":"<СЕКРЕТ>"}'
```
Проверить: `GET /subscriptions`. Бот отвечает только в личном диалоге; группы и каналы игнорирует. Код — `app/lib/bot-max.ts`, `app/app/api/bot/max/route.ts`.

## Локально
Сайт запущен на 127.0.0.1:3000 →
```
NODE_USE_ENV_PROXY=1 node --env-file=app/.env.local tools/bot/poll.mjs
```
(пока работает поллер, вебхук должен быть снят: `deleteWebhook`).
