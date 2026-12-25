import { after } from "next/server";
import { secretOk } from "@/lib/bot-telegram";
import { handleTgUpdate, type TgUpdate } from "@/lib/bot-update";
import { readLimited } from "@/lib/body";

// Вебхук Telegram: бот для покупателей (размер → наличие и цены). Подключение — web/tools/bot/README.md.
// Отвечаем 200 сразу, сообщение отправляем в after(): Telegram не ждёт и не повторяет доставку.

const ok = () => Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  if (!secretOk(req.headers.get("x-telegram-bot-api-secret-token"))) return Response.json({ ok: false }, { status: 401 });
  const raw = await readLimited(req, 100_000);
  if (raw === null) return ok();
  let u: TgUpdate;
  try { u = JSON.parse(raw); } catch { return ok(); }
  if (!u || typeof u !== "object") return ok();
  after(() => handleTgUpdate(u).catch((e) => console.warn("bot:", e instanceof Error ? e.message : e)));
  return ok();
}
