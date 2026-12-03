import "server-only";

/**
 * Уведомления о новых заказах и заявках партнёров (владелец 03.12: «должны получать уведомление и обрабатывать»).
 * Канал — Telegram-бот: TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в .env.local (в git не кладём).
 * Персональных данных в сообщении нет — только номер, тип и сумма; имя и телефон — в админке.
 * Так данные покупателей не уходят в сторонний сервис (152-ФЗ, без трансграничной передачи).
 */
export function notifyConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
}

export function buildNotice(kind: "order" | "lead", id: string, extra: string, siteUrl: string): string {
  const what = kind === "order" ? "Новый заказ" : "Новая заявка партнёра";
  const path = kind === "order" ? "/admin/zakazy/" : "/admin/partnery/";
  return `${what} ${id}${extra ? ` · ${extra}` : ""}\n${siteUrl.replace(/\/$/, "")}${path}`;
}

/** Не бросает: уведомление не должно ломать оформление заказа */
export async function notify(text: string): Promise<boolean> {
  if (!notifyConfigured()) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch {
    return false;
  }
}
