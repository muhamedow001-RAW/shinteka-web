import "server-only";
import type { BotReply } from "./bot";
import { parseStartPayload } from "./order-status";
import { subscribeReply, unsubscribe } from "./order-notify";

/** Команды бота про заказ: подписка по ссылке «Следить» и «стоп». Не про заказ — null (обычный бот-подборщик) */
export async function orderBotReply(ch: "tg" | "max", chatId: number, text: string): Promise<BotReply | null> {
  const sub = parseStartPayload(text);
  if (sub) return subscribeReply(ch, chatId, sub.id, sub.token);
  if (/^\/?(стоп|stop|отписаться)$/i.test(text.trim())) {
    const n = await unsubscribe(ch, chatId);
    return { text: n ? "Готово: больше не буду присылать статусы заказов." : "Вы не подписаны на статусы заказов.", buttons: [] };
  }
  return null;
}
