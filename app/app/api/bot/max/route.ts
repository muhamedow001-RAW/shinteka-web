import { after } from "next/server";
import { replyFor } from "@/lib/bot-telegram";
import { maxIncoming, maxSecretOk, maxSend } from "@/lib/bot-max";
import { readLimited } from "@/lib/body";
import { orderBotReply } from "@/lib/order-bot";

// Вебхук Макс: тот же бот для покупателей, что в Telegram. Подключение — web/tools/bot/README.md.
// Отвечаем 200 сразу (Макс ждёт до 30 с и повторяет доставку), сообщение отправляем в after().

const ok = () => Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  if (!maxSecretOk(req.headers.get("x-max-bot-api-secret"))) return Response.json({ ok: false }, { status: 401 });
  const raw = await readLimited(req, 100_000);
  if (raw === null) return ok();
  let u: unknown;
  try { u = JSON.parse(raw); } catch { return ok(); }
  const inc = maxIncoming(u);
  if (!inc) return ok();
  after(async () => { if (!(await maxSend(inc.userId, (await orderBotReply("max", inc.userId, inc.text)) ?? (await replyFor(inc.text))))) console.warn("bot: ответ в Макс не отправлен"); });
  return ok();
}
