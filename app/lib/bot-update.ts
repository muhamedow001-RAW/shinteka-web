import "server-only";
import { orderStep } from "./bot-order";
import { botData, replyFor, tgCall, tgMessage, tgSend } from "./bot-telegram";
import { notify, notifyConfigured } from "./notify";
import { orderBotReply } from "./order-bot";
import { hitLimit } from "./security";

/** Событие Telegram → ответ покупателю. Приходит вебхуком (сервер) или опросом (lib/bot-poll.ts); только личный чат. */
export interface TgUpdate {
  message?: { chat?: { id?: number; type?: string }; text?: string };
  callback_query?: { id?: string; data?: string; message?: { chat?: { id?: number; type?: string } } };
}
/** Команды меню и ссылки из канала → обычный вопрос боту */
export function commandText(text: string): string {
  const size = /^\/start size-(\d{3})-(\d{2})-r(\d{2})$/.exec(text.trim());
  if (size) return `${size[1]}/${size[2]} R${size[3]}`;
  const cmd = /^\/(adres|montazh|dostavka)\b/.exec(text.trim())?.[1];
  return cmd ? { adres: "адрес", montazh: "монтаж", dostavka: "доставка" }[cmd]! : text;
}

export async function handleTgUpdate(u: TgUpdate): Promise<void> {
  const cb = u.callback_query, chat = cb ? cb.message?.chat : u.message?.chat;
  if (!chat?.id || chat.type !== "private") return;
  const id = chat.id;
  if (!hitLimit(`tgbot:${id}`, 40, 60_000)) return; // поток сообщений от одного человека бота не займёт
  let sent = true;
  if (cb) {
    if (cb.id) await tgCall("answerCallbackQuery", { callback_query_id: cb.id }); // убрать «часики» на кнопке
    const data = await botData();
    const { reply, summary } = orderStep(typeof cb.data === "string" ? cb.data.slice(0, 64) : "", data);
    sent = await tgSend(tgMessage(id, reply));
    // пока сайт не открыт, заказ завершается звонком — владелец видит, что его ждать; данных покупателя здесь нет
    if (summary && data.sitePublic === false && notifyConfigured() && hitLimit(`tgbot-order:${id}`, 3, 3600_000)) await notify(`В боте собрали заказ: ${summary}. Покупателю предложено позвонить.`);
  } else if (typeof u.message?.text === "string") {
    const text = commandText(u.message.text);
    sent = await tgSend(tgMessage(id, (await orderBotReply("tg", id, text)) ?? (await replyFor(text, true))));
  }
  if (!sent) console.warn("bot: ответ в Telegram не отправлен");
}
