import { after } from "next/server";
import { replyFor, secretOk, tgMessage, tgSend } from "@/lib/bot-telegram";
import { readLimited } from "@/lib/body";
import { orderBotReply } from "@/lib/order-bot";

// Вебхук Telegram: бот для покупателей (размер → наличие и цены). Подключение — web/tools/bot/README.md.
// Отвечаем 200 сразу, сообщение отправляем в after(): Telegram не ждёт и не повторяет доставку.

const ok = () => Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  if (!secretOk(req.headers.get("x-telegram-bot-api-secret-token"))) return Response.json({ ok: false }, { status: 401 });
  const raw = await readLimited(req, 100_000);
  if (raw === null) return ok();
  let u: { message?: { chat?: { id?: number; type?: string }; text?: string } };
  try { u = JSON.parse(raw); } catch { return ok(); }
  const m = u.message;
  // только личные сообщения с текстом: группы и прочие события игнорируем
  if (!m?.chat?.id || m.chat.type !== "private" || typeof m.text !== "string") return ok();
  const chatId = m.chat.id;
  const text = m.text;
  after(async () => { if (!(await tgSend(tgMessage(chatId, (await orderBotReply("tg", chatId, text)) ?? (await replyFor(text)))))) console.warn("bot: ответ в Telegram не отправлен"); });
  return ok();
}
