import "server-only";
import { timingSafeEqual } from "crypto";
import { botReply, cleanInput, type BotData, type BotReply } from "./bot";
import { getActivePoints, getDelivery, getPrices } from "./store";
import { contacts } from "./contacts";
import { SITE, sitePublic } from "./site";

/**
 * Telegram-адаптер бота для покупателей. Токен — тот же бот, что шлёт уведомления владельцу
 * (TELEGRAM_BOT_TOKEN) или отдельный TELEGRAM_SHOP_BOT_TOKEN. Переписку не сохраняем.
 */
export const shopToken = () => process.env.TELEGRAM_SHOP_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || "";

export async function botData(): Promise<BotData> {
  const [points, prices, delivery] = await Promise.all([getActivePoints(), getPrices(), getDelivery()]);
  return { points, prices, zones: delivery.zones, phone: (await contacts()).phone, siteUrl: SITE.url, sitePublic: sitePublic() };
}
/** order — мессенджер умеет кнопки заказа */
export async function replyFor(text: string, order = false): Promise<BotReply> {
  return botReply(cleanInput(text), { ...(await botData()), order });
}
/** Ссылки на сайт до его запуска не показываем: Telegram не принимает локальный адрес и не отправит всё сообщение */
export const usable = (r: BotReply) => r.buttons.filter((b) => b.cb || (b.url && (sitePublic() || !b.url.startsWith(SITE.url))));

/** Ответ в формате sendMessage: кнопки-ссылки под сообщением */
export const tgMessage = (chatId: number, r: BotReply, buttons = usable(r)) => ({
  chat_id: chatId,
  text: r.text,
  disable_web_page_preview: true,
  ...(buttons.length ? { reply_markup: { inline_keyboard: buttons.map((b) => [{ text: b.text.slice(0, 60), ...(b.cb ? { callback_data: b.cb } : { url: b.url }) }]) } } : {}),
});

/** Запрос к Telegram от имени бота покупателей. null — не получилось (ключ в журнал не пишем) */
export async function tgCall<T = unknown>(method: string, body: object, timeout = 8000): Promise<T | null> {
  const token = shopToken();
  if (!token) return null;
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout),
    });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string } | null;
    if (!r.ok) console.warn(`bot: Telegram отказал (${method}, ${r.status}: ${j?.description ?? ""})`);
    return r.ok && j?.ok ? j.result ?? null : null;
  } catch {
    return null;
  }
}
export const tgSend = async (body: object): Promise<boolean> => (await tgCall("sendMessage", body)) !== null;

/** Секрет вебхука (setWebhook secret_token) — сравнение за постоянное время */
export function secretOk(got: string | null): boolean {
  const want = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
  if (!want || !got) return false;
  const a = Buffer.from(got), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}
