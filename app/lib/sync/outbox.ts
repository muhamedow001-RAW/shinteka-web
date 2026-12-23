import "server-only";
import { buildNotice, notify } from "../notify";
import { refreshCustomerStatus } from "../order-notify";
import { SITE } from "../site";
import { randomUUID } from "node:crypto";
import { RETRY_DELAYS_S, type CancelOrderRequest, type CreateOrderRequest, type OrderNotice, type OrderNoticesRequest } from "../tires-sync/contract";
import type { CallbackCreateRequest, CreateBookingRequest, LeadCreateRequest } from "../tires-sync/contract";
import { getCallbacks, getLeads, getPoints, saveCallbacks, saveLeads, transaction } from "../store";
import { TsApiError, ts } from "../tires-sync/client";
import { getTsPoints } from "./catalog";
import { journal } from "./events";
import { FILES, readJson, updateJson, withLock } from "./files";
import { orderToTsRequest, type SiteOrderLike } from "./map";
import { applyTsBooking, applyTsOrder, getTsOrderState, setOrderLink } from "./orders";

// Исходящая очередь сайт → TS (app/data/ts-outbox.json). Статусы: pending → sent → acked | failed.
// Повторы: RETRY_DELAYS_S (1 м … 24 ч) с джиттером; Idempotency-Key живёт в записи — повтор не создаст дубль в TS.

export type OutboxKind = "order.create" | "order.cancel" | "order.notices" | "callback.create" | "lead.create" | "booking.create";
export type OutboxStatus = "pending" | "sent" | "acked" | "failed";

export interface OutboxItem {
  id: string;
  kind: OutboxKind;
  /** id заказа/записи на сайте */
  ref: string;
  idempotencyKey: string;
  body: unknown;
  status: OutboxStatus;
  attempts: number;
  nextAt: number;
  sentAt?: number;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

/** «sent» дольше этого — процесс упал во время отправки; возвращаем в очередь (ключ тот же) */
const STUCK_MS = 5 * 60_000;
const KEEP_DONE_MS = 30 * 864e5;

export const getOutbox = () => readJson<OutboxItem[]>(FILES.outbox, []);

/** Отправлять ли настоящие заказы (иначе test:true — TS не передаёт поставщику). По умолчанию — тест. */
export const ordersLive = () => process.env.TS_ORDERS_LIVE === "1";

async function enqueue(kind: OutboxKind, ref: string, body: unknown): Promise<OutboxItem> {
  const now = new Date().toISOString();
  let item: OutboxItem | undefined;
  await updateJson<OutboxItem[]>(FILES.outbox, [], (list) => {
    // одна активная задача на (kind, ref): повторный вызов не плодит дубли
    item = list.find((x) => x.kind === kind && x.ref === ref && x.status !== "failed");
    if (item) return list;
    item = { id: randomUUID(), kind, ref, idempotencyKey: randomUUID(), body, status: "pending", attempts: 0, nextAt: Date.now(), createdAt: now, updatedAt: now };
    list.push(item);
    return list;
  });
  return item!;
}

/** Поставить заказ сайта в очередь на передачу в TS. Заказ сразу получает статус связи «pending_ts». */
export async function enqueueOrder(order: SiteOrderLike): Promise<OutboxItem> {
  const req: CreateOrderRequest = orderToTsRequest(order, await getTsPoints(), !ordersLive(), await getPoints());
  await setOrderLink(order.id, "pending_ts");
  const item = await enqueue("order.create", order.id, req);
  await journal({ kind: "outbox", type: "order.create", ref: order.id, result: "queued" });
  return item;
}

/** Отмена клиентом (только если TS разрешает: cancellable; иначе TS ответит 409 in_work) */
export async function enqueueCancel(siteOrderId: string, reason = "отменил клиент, сайт"): Promise<OutboxItem> {
  const body: CancelOrderRequest = { reason };
  return enqueue("order.cancel", siteOrderId, body);
}

/**
 * Отмена из админки сайта. Заказ точно не уходил в TS — снимаем его с очереди и отменяем у себя ("local").
 * Уходил или мог уйти (обрыв связи на отправке) — просим TS отменить: статус поменяется, когда TS подтвердит ("ts").
 */
export async function cancelFromAdmin(siteOrderId: string): Promise<"local" | "ts"> {
  const st = await getTsOrderState(siteOrderId);
  let atTs = Boolean(st?.tsId);
  await updateJson<OutboxItem[]>(FILES.outbox, [], (list) => {
    if (atTs) return list;
    const c = list.find((x) => x.kind === "order.create" && x.ref === siteOrderId && x.status !== "failed");
    if (c && (c.status !== "pending" || c.attempts > 0)) {
      atTs = true;
      return list;
    }
    // не отправлялся или отклонён: убираем, чтобы «Повторить неотправленные» не передал отменённый заказ
    return list.filter((x) => !(x.kind === "order.create" && x.ref === siteOrderId));
  });
  if (!atTs) return "local";
  await enqueueCancel(siteOrderId, "отмена из админки сайта");
  return "ts";
}

/** Журнал уведомлений покупателю → панель TS. ref уникален на пачку: повтор пачки не задвоится (Idempotency-Key) */
export async function enqueueNotices(siteOrderId: string, notices: OrderNotice[]): Promise<OutboxItem | null> {
  if (!notices.length) return null;
  const body: OrderNoticesRequest = { siteOrderId, notices };
  return enqueue("order.notices", `${siteOrderId}@${notices.map((n) => n.channel + n.at).join(",")}`, body);
}

/** Заявка на звонок → задача в панели TS */
async function setCallbackTsId(siteId: string, tsId: number) {
  await transaction(async () => {
    const all = await getCallbacks();
    const c = all.find((x) => x.id === siteId);
    if (c && c.tsId !== tsId) { c.tsId = tsId; await saveCallbacks(all); }
  });
}

/** Заявка партнёра → лид в «B2B-клиенты» TS */
export async function enqueueLead(req: LeadCreateRequest): Promise<OutboxItem> {
  return enqueue("lead.create", req.siteId, req);
}
async function setLeadTsId(siteId: string, tsId: number) {
  await transaction(async () => {
    const all = await getLeads();
    const l = all.find((x) => x.id === siteId);
    if (l && l.tsId !== tsId) { l.tsId = tsId; await saveLeads(all); }
  });
}

export async function enqueueCallback(req: CallbackCreateRequest): Promise<OutboxItem> {
  return enqueue("callback.create", req.siteId, req);
}

export async function enqueueBooking(req: CreateBookingRequest): Promise<OutboxItem> {
  return enqueue("booking.create", req.id, req);
}

export interface FlushResult {
  sent: number;
  acked: number;
  retry: number;
  failed: number;
  left: number;
}

/** Отправить всё, что пора. Один flush за раз. */
export function flushOutbox(limit = 50): Promise<FlushResult> {
  return withLock("ts-outbox-flush", async () => {
    const res: FlushResult = { sent: 0, acked: 0, retry: 0, failed: 0, left: 0 };
    const now = Date.now();
    // взять пачку и пометить «sent»
    const batch: OutboxItem[] = [];
    await updateJson<OutboxItem[]>(FILES.outbox, [], (list) => {
      for (const x of list) {
        const stuck = x.status === "sent" && now - (x.sentAt ?? 0) > STUCK_MS;
        if (batch.length < limit && ((x.status === "pending" && x.nextAt <= now) || stuck)) {
          x.status = "sent";
          x.sentAt = now;
          x.updatedAt = new Date(now).toISOString();
          batch.push({ ...x });
        }
      }
      // чистка: выполненные/проваленные старше 30 дней
      return list.filter((x) => !((x.status === "acked" || x.status === "failed") && now - Date.parse(x.updatedAt) > KEEP_DONE_MS));
    });

    for (const item of batch) {
      res.sent++;
      let status: OutboxStatus;
      let lastError: string | undefined;
      try {
        await deliver(item);
        status = "acked";
        res.acked++;
      } catch (e) {
        const retryable = !(e instanceof TsApiError) || e.retryable;
        const attempts = item.attempts + 1;
        lastError = e instanceof TsApiError ? `${e.status} ${e.code}: ${e.message}` : String(e);
        if (retryable && attempts <= RETRY_DELAYS_S.length) {
          status = "pending";
          item.nextAt = Date.now() + jitter(RETRY_DELAYS_S[attempts - 1] * 1000);
          res.retry++;
          if (item.kind === "order.create") await setOrderLink(item.ref, "pending_ts", lastError.slice(0, 200));
        } else {
          status = "failed";
          res.failed++;
          await onFailed(item, e instanceof TsApiError ? (retryable ? "undelivered" : e.code) : "undelivered");
        }
        item.attempts = attempts;
      }
      await updateJson<OutboxItem[]>(FILES.outbox, [], (list) => {
        const x = list.find((y) => y.id === item.id);
        if (x) Object.assign(x, { status, attempts: item.attempts, nextAt: item.nextAt, lastError, updatedAt: new Date().toISOString() });
        return list;
      });
      await journal({ kind: "outbox", type: item.kind, ref: item.ref, result: status, detail: lastError });
    }
    res.left = (await getOutbox()).filter((x) => x.status === "pending" || x.status === "sent").length;
    return res;
  });
}

const jitter = (ms: number) => Math.round(ms * (0.85 + Math.random() * 0.3));

async function deliver(item: OutboxItem): Promise<void> {
  switch (item.kind) {
    case "order.create": {
      await setOrderLink(item.ref, "sent");
      // повторы внутри вызова — 1 (короткие), дальше повторяет очередь по расписанию
      const r = await ts.createOrder(item.body as CreateOrderRequest, item.idempotencyKey, 1);
      await applyTsOrder(r.order);
      if (r.order.siteOrderId) void refreshCustomerStatus(r.order.siteOrderId).catch(() => undefined);
      return;
    }
    case "order.cancel": {
      const st = await getTsOrderState(item.ref);
      if (!st?.tsId) throw new TsApiError(0, "network", "заказ ещё не передан в TS — отмена позже"); // повторяемая
      const r = await ts.cancelOrder(st.tsId, item.body as CancelOrderRequest, item.idempotencyKey, 1);
      await applyTsOrder(r.order);
      if (r.order.siteOrderId) void refreshCustomerStatus(r.order.siteOrderId).catch(() => undefined);
      return;
    }
    case "order.notices": {
      const st = await getTsOrderState((item.body as OrderNoticesRequest).siteOrderId);
      if (!st?.tsId) throw new TsApiError(0, "network", "заказ ещё не передан в TS — журнал позже"); // повторяемая
      await ts.addOrderNotices(st.tsId, item.body as OrderNoticesRequest, item.idempotencyKey, 1);
      return;
    }
    case "callback.create": {
      const r = await ts.createCallback(item.body as CallbackCreateRequest, item.idempotencyKey, 1);
      await setCallbackTsId(item.ref, r.id);
      return;
    }
    case "lead.create": {
      const r = await ts.createLead(item.body as LeadCreateRequest, item.idempotencyKey, 1);
      await setLeadTsId(item.ref, r.id);
      return;
    }
    case "booking.create": {
      const r = await ts.createBooking(item.body as CreateBookingRequest, item.idempotencyKey, 1);
      await applyTsBooking(r.booking);
      return;
    }
  }
}

const FAIL_TEXT: Record<string, string> = {
  price_changed: "цена изменилась, позвоните клиенту",
  out_of_stock: "шин уже нет в наличии, позвоните клиенту",
  in_work: "заказ уже в работе, отмените в панели",
  undelivered: "нет связи с панелью, проверьте вручную",
};

async function onFailed(item: OutboxItem, code: string) {
  if (item.kind === "order.create") await setOrderLink(item.ref, "failed", code);
  // покупателю уже сказано «принят» — владелец должен узнать об отказе сразу, а не при заходе в админку
  if (item.kind === "order.create" || item.kind === "order.cancel")
    await notify(buildNotice(item.kind === "order.create" ? "orderFailed" : "cancelFailed", item.ref, FAIL_TEXT[code] ?? code, SITE.url));
  // задача админу: видно в журнале и в статусе связи заказа (админка показывает «не дошло в TS»)
  await journal({ kind: "error", type: item.kind, ref: item.ref, result: "failed", detail: code });
}

/** «Повторить неотправленные» из админки: failed → снова в очередь с нуля попыток (тот же Idempotency-Key — дублей в TS не будет) */
export async function retryFailed(): Promise<number> {
  let n = 0;
  await updateJson<OutboxItem[]>(FILES.outbox, [], (list) => {
    for (const x of list)
      if (x.status === "failed") {
        Object.assign(x, { status: "pending" as OutboxStatus, attempts: 0, nextAt: 0, updatedAt: new Date().toISOString() });
        n++;
      }
    return list;
  });
  if (n) await journal({ kind: "outbox", type: "retryFailed", result: "pending", detail: `вернули в очередь: ${n}` });
  return n;
}
