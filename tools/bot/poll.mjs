// Локальная проверка бота без публичного адреса: забирает сообщения из Telegram (getUpdates)
// и пересылает их в вебхук запущенного сайта. На сервере вместо этого — setWebhook (README.md).
// Запуск: node --env-file=app/.env.local tools/bot/poll.mjs [http://127.0.0.1:3000]
// На ПК владельца Telegram — через VPN: добавить NODE_USE_ENV_PROXY=1.
const token = process.env.TELEGRAM_SHOP_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const site = (process.argv[2] || "http://127.0.0.1:3000").replace(/\/$/, "");
if (!token || !secret) { console.error("Нужны TELEGRAM_BOT_TOKEN и TELEGRAM_WEBHOOK_SECRET в app/.env.local"); process.exit(1); }
const until = Date.now() + Number(process.env.POLL_MINUTES || 30) * 60_000;
let offset = 0, n = 0;
console.log("Бот слушает сообщения… (Ctrl+C — стоп)");
while (Date.now() < until) {
  try {
    const r = await (await fetch(`https://api.telegram.org/bot${token}/getUpdates`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ offset, timeout: 50, allowed_updates: ["message"] }),
    })).json();
    for (const u of r.result || []) {
      offset = u.update_id + 1;
      const res = await fetch(`${site}/api/bot/telegram/`, {
        method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify(u),
      });
      console.log(`сообщение ${++n} → сайт ${res.status}`);
    }
  } catch (e) { console.log("повтор:", e.cause?.code || e.message); await new Promise((r) => setTimeout(r, 3000)); }
}
