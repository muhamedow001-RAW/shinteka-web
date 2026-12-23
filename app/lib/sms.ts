import "server-only";
import { shared } from "./shared";

/**
 * SMS покупателю о статусе заказа через SMS.ru (российский оператор рассылки; документация — sms.ru/api/send).
 * Включается переменными: SMS_RU_API_ID (ключ из личного кабинета), SMS_FROM (имя отправителя, согласованное
 * с SMS.ru; пусто — отправитель по умолчанию). SMS_TEST=1 — проверка без отправки и без списания денег.
 * Номер телефона уходит только оператору рассылки в России; текст — номер заказа и статус, без имени.
 */
export const smsConfigured = () => Boolean(process.env.SMS_RU_API_ID);

/** +7 (981) 173-66-25 → 79811736625; не российский мобильный — null */
export function smsPhone(phone: string): string | null {
  let d = phone.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("8")) d = "7" + d.slice(1);
  if (d.length === 10 && d.startsWith("9")) d = "7" + d;
  return /^79\d{9}$/.test(d) ? d : null;
}

/** Предел SMS в сутки (SMS_DAILY_MAX, по умолчанию 200): если сайт атакуют поддельными заказами, баланс не сгорит */
const budget = shared("sms", () => ({ day: "", sent: 0 }));
function smsBudget(): boolean {
  const today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  if (today !== budget.day) { budget.day = today; budget.sent = 0; }
  const max = Number(process.env.SMS_DAILY_MAX || 200);
  if (budget.sent >= max) return false;
  budget.sent++;
  return true;
}

/** Не бросает: SMS не должна ломать смену статуса */
export async function sendSms(phone: string, text: string): Promise<boolean> {
  const to = smsPhone(phone);
  const key = process.env.SMS_RU_API_ID;
  if (!to || !key) return false;
  if (!smsBudget()) {
    console.warn("sms: дневной предел исчерпан, сообщение не отправлено");
    return false;
  }
  const body = new URLSearchParams({ api_id: key, to, msg: text, json: "1" });
  if (process.env.SMS_FROM) body.set("from", process.env.SMS_FROM);
  if (process.env.SMS_TEST === "1") body.set("test", "1");
  try {
    const r = await fetch("https://sms.ru/sms/send", { method: "POST", body, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return false;
    const j = (await r.json()) as { status?: string; sms?: Record<string, { status?: string }> };
    return j.status === "OK" && j.sms?.[to]?.status === "OK";
  } catch {
    return false;
  }
}
