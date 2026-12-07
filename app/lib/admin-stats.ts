import type { CallbackRequest } from "./callbacks";
import type { PartnerLead } from "./partners";
import type { Order } from "./types";

/** Статусы заказа в админке сайта (порядок — путь заказа) */
export const ORDER_STATUS_LABEL: Record<Order["status"], string> = {
  new: "Новый (не обработан)",
  sent_to_ts: "Передан в Tires Sync",
  confirmed: "Заказ оформлен",
  at_point: "На точке (ждём клиента)",
  issued: "Выдан",
  cancelled: "Отменён",
};
export const ORDER_STATUSES = Object.keys(ORDER_STATUS_LABEL) as Order["status"][];
export const isOrderStatus = (v: unknown): v is Order["status"] => typeof v === "string" && v in ORDER_STATUS_LABEL;

/** Следующий шаг заказа — одна кнопка в списке. Отправку в TS делает очередь сама, поэтому из «Новый» сразу «Оформлен». */
export const NEXT_ORDER_STEP: Partial<Record<Order["status"], { to: Order["status"]; label: string }>> = {
  new: { to: "confirmed", label: "Оформлен" },
  sent_to_ts: { to: "confirmed", label: "Оформлен" },
  confirmed: { to: "at_point", label: "Привезли на точку" },
  at_point: { to: "issued", label: "Выдан" },
};

const DAY = 864e5;
const digits = (s: string) => s.replace(/\D/g, "");

/** Цифры телефона из запроса входят в телефон; «8 921…» = «+7 921…» */
export function phoneHas(phone: string, query: string): boolean {
  const d = digits(query);
  if (d.length < 3) return false;
  const p = digits(phone);
  return p.includes(d) || (d.length >= 4 && d[0] === "8" && p.includes("7" + d.slice(1)));
}

/** Поиск заказа: номер, имя, телефон (по цифрам, от 3) */
export function orderMatches(o: Pick<Order, "id" | "name" | "phone">, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  if (phoneHas(o.phone, s)) return true;
  return o.id.toLowerCase().includes(s) || o.name.toLowerCase().includes(s);
}

export interface Revenue {
  count: number;
  sum: number;
}

/** Выручка по оформленным заказам за последние N дней (без отменённых), сумма заказа целиком */
export function revenue(orders: Order[], days: number, now = Date.now()): Revenue {
  const from = now - days * DAY;
  const list = orders.filter((o) => o.status !== "cancelled" && Date.parse(o.createdAt) >= from);
  return { count: list.length, sum: list.reduce((a, o) => a + o.total, 0) };
}

export interface Attention {
  kind: "order" | "call" | "lead" | "ready" | "sync" | "article";
  text: string;
  href: string;
  /** срочно — красным */
  urgent?: boolean;
}

const hoursAgo = (iso: string, now: number) => (now - Date.parse(iso)) / 3600e3;

/**
 * «Требует внимания»: необработанные заказы, заявки, заказы на точке без звонка клиенту.
 * Срочно — заказ или заявка без ответа больше 2 часов (в рабочее время это потерянный клиент).
 */
export function attention(orders: Order[], calls: CallbackRequest[], leads: PartnerLead[], now = Date.now(), drafts = 0): Attention[] {
  const out: Attention[] = [];
  for (const o of orders.filter((x) => x.status === "new").sort((a, b) => a.createdAt.localeCompare(b.createdAt)))
    out.push({ kind: "order", text: `Заказ ${o.id} — ${o.name}, не обработан`, href: `/admin/zakazy/?status=new#order-${o.id}`, urgent: hoursAgo(o.createdAt, now) > 2 });
  for (const o of orders.filter((x) => x.status === "at_point" && !(x.notices ?? []).some((n) => n.ch === "call" || (n.ok && n.s === "ready"))))
    out.push({ kind: "ready", text: `Заказ ${o.id} на точке — клиенту ещё не сообщили`, href: `/admin/zakazy/?status=at_point#order-${o.id}` });
  for (const c of calls.filter((x) => x.status === "new").sort((a, b) => a.createdAt.localeCompare(b.createdAt)))
    out.push({ kind: "call", text: `Перезвонить${c.name ? ` ${c.name}` : ""}: ${c.phone}${c.night ? " (оставлена ночью)" : ""}`, href: `/admin/zvonki/?status=new#call-${c.id}`, urgent: hoursAgo(c.createdAt, now) > 2 });
  for (const l of leads.filter((x) => x.status === "new"))
    out.push({ kind: "lead", text: `Заявка партнёра: ${l.name}`, href: `/admin/partnery/?status=new#lead-${l.id}` });
  if (drafts) out.push({ kind: "article", text: `Статьи ждут одобрения: ${drafts}`, href: "/admin/stati/?status=draft" });
  return out;
}

/** Последнее уведомление покупателю по каналу: когда и дошло ли (по журналу заказов) */
export function lastNotice(orders: Order[], ch: "sms" | "tg" | "max" | "call"): { at: string; ok: boolean } | null {
  let best: { at: string; ok: boolean } | null = null;
  for (const o of orders) for (const n of o.notices ?? []) if (n.ch === ch && (!best || n.at > best.at)) best = { at: n.at, ok: n.ok };
  return best;
}

/** Счётчики по статусам для фильтров списка */
export function countBy<T extends string>(items: { status: T }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of items) out[i.status] = (out[i.status] ?? 0) + 1;
  return out;
}

export const rubShort = (n: number) => `${Math.round(n).toLocaleString("ru-RU")} ₽`;
