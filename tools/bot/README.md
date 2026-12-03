# Бот для покупателей (Telegram; Макс — следующий шаг)

Покупатель пишет размер («205/55 R16 зима», «шипы 215 60 16») — бот отвечает моделями в наличии, ценой за шт и комплект, остатком на точках и ценой монтажа. Ещё понимает: адреса/часы, монтаж, доставка, телефон, оплата. Ответы — из каталога и прайса сайта (`lib/bot.ts`), без платного ИИ. Переписку не храним.

## Переменные (app/.env.local / сервер)
- `TELEGRAM_BOT_TOKEN` — бот (тот же, что шлёт уведомления владельцу) или отдельный `TELEGRAM_SHOP_BOT_TOKEN`.
- `TELEGRAM_WEBHOOK_SECRET` — случайная строка 32+ символов (A–Z, a–z, 0–9, _ -).

## На сервере (после запуска домена)
```
curl -X POST "https://api.telegram.org/bot<ТОКЕН>/setWebhook" -d "url=https://shinteka.ru/api/bot/telegram/" -d "secret_token=<СЕКРЕТ>" -d "allowed_updates=[\"message\"]"
```
Проверить: `getWebhookInfo`. Описание и команды бота — в @BotFather (/setdescription, /setcommands: start — Подобрать шины).

## Локально
Сайт запущен на 127.0.0.1:3000 →
```
NODE_USE_ENV_PROXY=1 node --env-file=app/.env.local tools/bot/poll.mjs
```
(пока работает поллер, вебхук должен быть снят: `deleteWebhook`).
