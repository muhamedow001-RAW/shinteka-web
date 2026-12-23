/**
 * Статусы заказа для покупателя (владелец 05.12). Чистые функции — без ввода-вывода.
 *
 * Что видит покупатель        | что это у нас
 * «Принят»                    | новый заказ, ещё не обработан
 * «Заказ обрабатывается»      | заказ оформлен (у поставщика); готовим к выдаче 1–2 дня
 * «Готов к выдаче»            | товар на точке, ждём клиента
 * «Передан в доставку»        | доставка на адрес
 * «Выполнен»                  | выдан
 * «Отменён»                   | отказ, невыкуп или ручная отмена
 * «В пути» не показываем: такого статуса нет ни в панели, ни у поставщика.
 */
import type { Order } from "./types";
import type { SiteOrderStatus } from "./tires-sync/types";
import { SUPPLIER_DAYS } from "./stock";

export type CustomerStatus = "accepted" | "processing" | "ready" | "shipped" | "done" | "cancelled";

export const CUSTOMER_LABEL: Record<CustomerStatus, string> = {
  accepted: "Принят",
  processing: "Заказ обрабатывается",
  ready: "Готов к выдаче",
  shipped: "Передан в доставку",
  done: "Выполнен",
  cancelled: "Отменён",
};

/** Порядок шагов на шкале (отмена — отдельно) */
export const STEPS_PICKUP: CustomerStatus[] = ["accepted", "processing", "ready", "done"];
export const STEPS_DELIVERY: CustomerStatus[] = ["accepted", "processing", "shipped", "done"];

/** Статус в админке сайта → статус для покупателя */
const FROM_SITE: Record<Order["status"], CustomerStatus> = {
  new: "accepted",
  sent_to_ts: "accepted",
  confirmed: "processing",
  at_point: "ready",
  issued: "done",
  cancelled: "cancelled",
};

/** Статус из Tires Sync → статус для покупателя */
const FROM_TS: Record<SiteOrderStatus, CustomerStatus> = {
  accepted: "accepted",
  placed: "processing",
  in_transit: "processing",
  in_work: "processing",
  ready: "ready",
  shipped: "shipped",
  done: "done",
  cancelled: "cancelled",
};

/** Статус из Tires Sync → статус в админке сайта; «принят» не трогаем */
const TO_SITE: Partial<Record<CustomerStatus, Order["status"]>> = { processing: "confirmed", shipped: "confirmed", ready: "at_point", done: "issued", cancelled: "cancelled" };
export const siteStatus = (s: CustomerStatus): Order["status"] | undefined => TO_SITE[s];

/** Текущий статус: если заказ уже в Tires Sync — по нему, иначе по админке сайта */
export function customerStatus(site: Order["status"], ts?: SiteOrderStatus): CustomerStatus {
  return ts ? FROM_TS[ts] : FROM_SITE[site];
}

export const isFinal = (s: CustomerStatus) => s === "done" || s === "cancelled";

/** Пояснение под статусом на странице заказа */
export function statusText(s: CustomerStatus, o: { pointName: string; hours: string; delivery: boolean; phone: string }): string {
  switch (s) {
    case "accepted":
      return "Заказ получен. Менеджер проверит его и позвонит, если нужно что-то уточнить.";
    case "processing":
      return o.delivery
        ? `Готовим заказ к доставке — обычно ${SUPPLIER_DAYS}. Когда передадим его в доставку, пришлём уведомление или позвонит менеджер.`
        : `Готовим заказ к выдаче — обычно ${SUPPLIER_DAYS}. За это время бесплатно привезём шины на точку «${o.pointName}». Когда всё будет готово, пришлём уведомление или позвонит менеджер — гадать и ждать не нужно.`;
    case "ready":
      return o.delivery
        ? "Заказ готов. Менеджер согласует с вами время доставки."
        : `Шины ждут вас на точке «${o.pointName}»: ${o.hours.toLowerCase()}. Оплата при получении, поставить шины можно там же.`;
    case "shipped":
      return "Заказ передан в доставку. Оплата при получении.";
    case "done":
      return "Заказ выполнен. Спасибо, что выбрали Шинтеку!";
    case "cancelled":
      return `Заказ отменён. Если это ошибка или остались вопросы — позвоните: ${o.phone}.`;
  }
}

/** Короткое сообщение в мессенджер или SMS о смене статуса (без имени и телефона покупателя) */
export function statusMessage(s: CustomerStatus, o: { id: string; pointName: string; hours: string; delivery: boolean; url: string; phone: string }, sms = false): string {
  const head = `Шинтека: заказ ${o.id}`;
  const link = o.url ? `\n${o.url}` : "";
  switch (s) {
    case "accepted":
      return `${head} принят.${sms ? " Статус:" : " Следите за статусом по ссылке:"}${link}`;
    case "processing":
      return sms ? `${head} обрабатывается, готовим к выдаче ${SUPPLIER_DAYS}.` : `${head} обрабатывается: готовим к выдаче ${SUPPLIER_DAYS}. Сообщим, когда будет готов.${link}`;
    case "ready":
      return o.delivery
        ? `${head} готов. Менеджер согласует время доставки.`
        : `${head} готов к выдаче: ${o.pointName}, ${o.hours.toLowerCase()}. Оплата при получении.${sms ? "" : link}`;
    case "shipped":
      return `${head} передан в доставку.`;
    case "done":
      return `${head} выполнен. Спасибо!`;
    case "cancelled":
      return `${head} отменён. Вопросы: ${o.phone}`;
  }
}

/** Какие статусы отправляем SMS (платно — только важные) */
export const SMS_ON: CustomerStatus[] = ["accepted", "ready", "shipped", "cancelled"];

/** Ключ подписки в ссылке бота: z<номер>_<секрет> (Telegram — до 64 символов, Макс — до 128) */
export const startPayload = (id: string, token: string) => `z${id}_${token}`;
export function parseStartPayload(text: string): { id: string; token: string } | null {
  const m = text.trim().match(/^\/start\s+z([A-Z0-9]{2,20})_([a-f0-9]{12,32})$/);
  return m ? { id: m[1], token: m[2] } : null;
}

/** Дата и время по Москве: «5 декабря, 14:05» */
export function mskTime(iso: string): string {
  return new Date(iso).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}
