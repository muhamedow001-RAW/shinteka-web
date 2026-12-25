import { timingSafeEqual } from "crypto";
import type { BotReply } from "./bot";

/**
 * Адаптер бота для мессенджера Макс (dev.max.ru/docs-api). «Мозг» общий — lib/bot.ts.
 * Токен: MAX_BOT_TOKEN, секрет вебхука: MAX_WEBHOOK_SECRET (приходит в X-Max-Bot-Api-Secret).
 * Отвечаем только в личном диалоге; переписку не сохраняем.
 */
export const MAX_API = "https://platform-api2.max.ru";

/** Входящее событие → кому ответить и что он написал (null — не наше: группы, каналы, прочие события) */
export function maxIncoming(u: unknown): { userId: number; text: string } | null {
  if (!u || typeof u !== "object") return null;
  const x = u as {
    update_type?: string;
    user?: { user_id?: unknown };
    payload?: unknown;
    message?: { sender?: { user_id?: unknown }; recipient?: { chat_type?: string }; body?: { text?: unknown } };
  };
  if (x.update_type === "bot_started") {
    const id = x.user?.user_id;
    // ссылка max.ru/<бот>?start=<payload> — payload приходит в bot_started (до 128 символов)
    const p = typeof x.payload === "string" ? x.payload.trim().slice(0, 128) : "";
    return typeof id === "number" ? { userId: id, text: p ? `/start ${p}` : "/start" } : null;
  }
  if (x.update_type !== "message_created") return null;
  const m = x.message;
  const id = m?.sender?.user_id;
  if (m?.recipient?.chat_type !== "dialog" || typeof id !== "number" || typeof m.body?.text !== "string") return null;
  return { userId: id, text: m.body.text };
}

/** Тело POST /messages: текст + кнопки-ссылки, по одной в ряд */
export const maxMessage = (r: BotReply) => ({
  text: r.text.slice(0, 4000),
  disable_link_preview: true,
  ...(r.buttons.some((b) => b.url)
    ? { attachments: [{ type: "inline_keyboard", payload: { buttons: r.buttons.filter((b) => b.url).slice(0, 30).map((b) => [{ type: "link", text: b.text.slice(0, 128), url: b.url }]) } }] }
    : {}),
});

export async function maxSend(userId: number, r: BotReply): Promise<boolean> {
  const token = process.env.MAX_BOT_TOKEN;
  if (!token) return false;
  try {
    const res = await fetch(`${MAX_API}/messages?user_id=${userId}`, {
      method: "POST",
      headers: { Authorization: token, "content-type": "application/json" },
      body: JSON.stringify(maxMessage(r)),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Секрет подписки — сравнение за постоянное время */
export function maxSecretOk(got: string | null): boolean {
  const want = process.env.MAX_WEBHOOK_SECRET ?? "";
  if (!want || !got) return false;
  const a = Buffer.from(got), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}
