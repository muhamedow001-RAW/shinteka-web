import "server-only";
import { timingSafeEqual } from "crypto";
import { botReply, cleanInput, type BotReply } from "./bot";
import { getActivePoints, getDelivery, getPrices } from "./store";
import { SITE } from "./site";

/**
 * Telegram-адаптер бота для покупателей. Токен — тот же бот, что шлёт уведомления владельцу
 * (TELEGRAM_BOT_TOKEN) или отдельный TELEGRAM_SHOP_BOT_TOKEN. Переписку не сохраняем.
 */
export const shopToken = () => process.env.TELEGRAM_SHOP_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || "";

export async function replyFor(text: string): Promise<BotReply> {
  const [points, prices, delivery] = await Promise.all([getActivePoints(), getPrices(), getDelivery()]);
  return botReply(cleanInput(text), { points, prices, zones: delivery.zones, phone: SITE.phone, siteUrl: SITE.url });
}

/** Ответ в формате sendMessage: кнопки-ссылки под сообщением */
export const tgMessage = (chatId: number, r: BotReply) => ({
  chat_id: chatId,
  text: r.text,
  disable_web_page_preview: true,
  ...(r.buttons.length ? { reply_markup: { inline_keyboard: r.buttons.map((b) => [{ text: b.text.slice(0, 60), url: b.url }]) } } : {}),
});

export async function tgSend(body: object): Promise<boolean> {
  const token = shopToken();
  if (!token) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** Секрет вебхука (setWebhook secret_token) — сравнение за постоянное время */
export function secretOk(got: string | null): boolean {
  const want = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
  if (!want || !got) return false;
  const a = Buffer.from(got), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}
