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

const NOTICE = {
  order: ["Новый заказ", "/admin/zakazy/"],
  orderFailed: ["Tires Sync НЕ ПРИНЯЛ заказ", "/admin/zakazy/"],
  cancelFailed: ["Tires Sync НЕ ОТМЕНИЛ заказ", "/admin/zakazy/"],
  lead: ["Новая заявка партнёра", "/admin/partnery/"],
  callback: ["Заявка на звонок", "/admin/zvonki/"],
} as const;

export function buildNotice(kind: keyof typeof NOTICE, id: string, extra: string, siteUrl: string): string {
  const [what, path] = NOTICE[kind];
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
