import "server-only";
import { randomBytes, timingSafeEqual } from "crypto";
import type { Order } from "./types";
import { getOrders, getPoints, saveOrders, transaction } from "./store";
import { getTsOrderState } from "./sync/orders";
import { contacts } from "./contacts";
import { SITE } from "./site";
import { SMS_ON, customerStatus, isFinal, siteStatus, startPayload, statusMessage, type CustomerStatus } from "./order-status";
import { sendSms, smsConfigured } from "./sms";
import { tgMessage, tgSend } from "./bot-telegram";
import { maxSend } from "./bot-max";
import { catalogSource } from "./sync/catalog";
import { enqueueNotices, flushOutbox } from "./sync/outbox";

/** Журнал «что и когда сообщили клиенту» дублируем в панель Tires Sync (владелец 05.12: обязательно в панели) */
export async function pushNoticesToTs(orderId: string, log: Notice[]): Promise<void> {
  if (catalogSource() !== "ts" || !log.length) return;
  await enqueueNotices(orderId, log.map((n) => ({ channel: n.ch, status: n.s, delivered: n.ok, at: n.at })));
  await flushOutbox().catch(() => undefined);
}

/**
 * Уведомления покупателю о статусе заказа (владелец 05.12): страница заказа по ссылке,
 * подписка в Telegram / Макс по кнопке «Следить», SMS на важных шагах.
 * В сообщениях — номер заказа, статус и точка; имя и телефон не отправляем.
 */

export const newOrderToken = () => randomBytes(8).toString("hex");
export const orderPath = (o: Pick<Order, "id" | "token">) => `/zakaz/${o.id}/${o.token}/`;
export const orderUrl = (o: Pick<Order, "id" | "token">) => `${SITE.url.replace(/\/$/, "")}${orderPath(o)}`;

/** Заказ по ссылке: номер + секрет, сравнение за постоянное время */
export async function orderByToken(id: string, token: string): Promise<Order | null> {
  const o = (await getOrders()).find((x) => x.id === id);
  if (!o?.token || !token) return null;
  const a = Buffer.from(o.token), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b) ? o : null;
}

/** Текущий статус покупателя с учётом Tires Sync */
export async function currentStatus(o: Order): Promise<CustomerStatus> {
  const ts = await getTsOrderState(o.id).catch(() => undefined);
  return customerStatus(o.status, ts?.status);
}

async function pointInfo(o: Order) {
  const p = (await getPoints()).find((x) => x.id === o.pointId);
  return { pointName: p?.name ?? "точка", hours: p?.hours ?? "Ежедневно 9:00–20:00" };
}

type Notice = NonNullable<Order["notices"]>[number];

/** Отправить покупателю сообщение о статусе по всем доступным каналам; вернуть журнал */
async function deliver(o: Order, s: CustomerStatus): Promise<Notice[]> {
  const info = { id: o.id, ...(await pointInfo(o)), delivery: Boolean(o.delivery), url: o.token ? orderUrl(o) : "", phone: (await contacts()).phone };
  const at = new Date().toISOString();
  const out: Notice[] = [];
  const buttons = o.token ? [{ text: "Открыть заказ", url: orderUrl(o) }] : [];
  if (o.subs?.tg) out.push({ ch: "tg", s, at, ok: await tgSend(tgMessage(o.subs.tg, { text: statusMessage(s, { ...info, url: "" }), buttons })) });
  if (o.subs?.max) out.push({ ch: "max", s, at, ok: await maxSend(o.subs.max, { text: statusMessage(s, { ...info, url: "" }), buttons }) });
  if (smsConfigured() && SMS_ON.includes(s)) out.push({ ch: "sms", s, at, ok: await sendSms(o.phone, statusMessage(s, info, true)) });
  return out;
}

/**
 * Пересчитать статус покупателя после изменения в админке или из Tires Sync:
 * новый статус → запись в историю с датой и временем, уведомления, после выдачи/отмены — удалить подписки.
 */
export async function refreshCustomerStatus(orderId: string): Promise<void> {
  const o = (await getOrders()).find((x) => x.id === orderId);
  if (!o) return;
  const s = await currentStatus(o);
  // заказ ведётся в Tires Sync — статус оттуда ставим и в админке сайта, иначе он вечно висит «новым»
  const site = (await getTsOrderState(o.id).catch(() => undefined))?.tsId ? siteStatus(s) : undefined;
  if (site && site !== o.status) {
    await transaction(async () => {
      const all = await getOrders();
      const x = all.find((y) => y.id === orderId);
      if (x) { x.status = site; await saveOrders(all); }
    });
  }
  if (o.history?.at(-1)?.s === s) return;
  const at = new Date().toISOString();
  let changed: Order | undefined;
  await transaction(async () => {
    const all = await getOrders();
    const i = all.findIndex((x) => x.id === orderId);
    if (i < 0 || all[i].history?.at(-1)?.s === s) return;
    changed = { ...all[i], history: [...(all[i].history ?? []), { s, at }] };
    all[i] = changed;
    await saveOrders(all);
  });
  if (!changed) return;
  const log = await deliver(changed, s);
  await transaction(async () => {
    const all = await getOrders();
    const i = all.findIndex((x) => x.id === orderId);
    if (i < 0) return;
    all[i] = { ...all[i], notices: [...(all[i].notices ?? []), ...log], ...(isFinal(s) ? { subs: undefined } : {}) };
    await saveOrders(all);
  });
  await pushNoticesToTs(orderId, log);
}

/** Первое уведомление при оформлении (SMS «принят» со ссылкой) */
export async function notifyCreated(orderId: string): Promise<void> {
  const o = (await getOrders()).find((x) => x.id === orderId);
  if (!o) return;
  const log = await deliver(o, "accepted");
  if (!log.length) return;
  await transaction(async () => {
    const all = await getOrders();
    const i = all.findIndex((x) => x.id === orderId);
    if (i >= 0) { all[i] = { ...all[i], notices: [...(all[i].notices ?? []), ...log] }; await saveOrders(all); }
  });
  await pushNoticesToTs(orderId, log);
}

/** Подписка из бота по ссылке «Следить»: проверяем секрет и запоминаем чат */
export async function subscribe(ch: "tg" | "max", chatId: number, id: string, token: string): Promise<{ order: Order; status: CustomerStatus } | null> {
  const o = await orderByToken(id, token);
  if (!o) return null;
  const status = await currentStatus(o);
  if (isFinal(status)) return { order: o, status };
  await transaction(async () => {
    const all = await getOrders();
    const i = all.findIndex((x) => x.id === id);
    if (i >= 0) { all[i] = { ...all[i], subs: { ...all[i].subs, [ch]: chatId } }; await saveOrders(all); }
  });
  return { order: o, status };
}

/** «стоп» в боте — отписать чат от всех заказов */
export async function unsubscribe(ch: "tg" | "max", chatId: number): Promise<number> {
  let n = 0;
  await transaction(async () => {
    const all = await getOrders();
    for (const o of all) if (o.subs?.[ch] === chatId) { o.subs = { ...o.subs, [ch]: undefined }; n++; }
    if (n) await saveOrders(all);
  });
  return n;
}

/** Ответ бота на подписку */
export async function subscribeReply(ch: "tg" | "max", chatId: number, id: string, token: string): Promise<{ text: string; buttons: { text: string; url: string }[] }> {
  const r = await subscribe(ch, chatId, id, token);
  if (!r) return { text: "Не нашли такой заказ. Откройте ссылку со страницы заказа ещё раз или позвоните нам: " + (await contacts()).phone, buttons: [] };
  const info = { id: r.order.id, ...(await pointInfo(r.order)), delivery: Boolean(r.order.delivery), url: "", phone: (await contacts()).phone };
  const now = statusMessage(r.status, info);
  const head = isFinal(r.status) ? "" : `Готово: сообщу здесь, когда статус заказа ${r.order.id} изменится. Отписаться — напишите «стоп».\n\nСейчас: `;
  return { text: head + now, buttons: [{ text: "Открыть заказ", url: orderUrl(r.order) }] };
}

/** Кнопки «Следить в Telegram / Макс»: ссылки на ботов с ключом заказа; бот не настроен — пусто */
export function followLinks(o: Pick<Order, "id" | "token">): { tg: string; max: string } {
  if (!o.token) return { tg: "", max: "" };
  const p = startPayload(o.id, o.token);
  const tgUser = process.env.TELEGRAM_BOT_USERNAME, maxName = process.env.MAX_BOT_NAME;
  return {
    tg: tgUser && (process.env.TELEGRAM_SHOP_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN) ? `https://t.me/${tgUser}?start=${p}` : "",
    max: maxName && process.env.MAX_BOT_TOKEN ? `https://max.ru/${maxName}?start=${p}` : "",
  };
}
