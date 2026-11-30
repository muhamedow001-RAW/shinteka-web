import "server-only";
import { STAGE_TO_STATUS, type SiteOrderStatus, type TsBooking, type TsOrder } from "../tires-sync/types";
import { FILES, readJson, updateJson } from "./files";

// Состояние заказов сайта на стороне TS (ключ — id заказа сайта). Заказ у нас сразу «pending_ts»,
// после ответа TS — «acked» с tsId/version; дальше обновляется вебхуками и сверкой только по version.

export type TsLinkStatus = "pending_ts" | "sent" | "acked" | "failed";

export interface TsOrderState {
  siteOrderId: string;
  link: TsLinkStatus;
  tsId?: number;
  version: number;
  status?: SiteOrderStatus;
  stageCode?: string;
  stageName?: string;
  /** причина отказа передачи (price_changed, out_of_stock, undelivered…) или отмены */
  error?: string;
  /** позиции заказа кончились у поставщика (offer.unavailable) */
  unavailable?: string[];
  order?: TsOrder;
  updatedAt: string;
}

type OrdersFile = Record<string, TsOrderState>;

export const getTsOrders = () => readJson<OrdersFile>(FILES.orders, {});
export const getTsOrderState = async (siteOrderId: string) => (await getTsOrders())[siteOrderId];

export function setOrderLink(siteOrderId: string, link: TsLinkStatus, error?: string): Promise<void> {
  return updateJson<OrdersFile>(FILES.orders, {}, (cur) => {
    const prev = cur[siteOrderId];
    // заказ уже подтверждён вебхуком/ответом — откатывать в pending/sent нельзя
    if (prev?.link === "acked" && link !== "acked") return cur;
    cur[siteOrderId] = { ...(prev ?? { siteOrderId, version: 0 }), link, error, updatedAt: new Date().toISOString() };
    return cur;
  }).then(() => undefined);
}

export type ApplyResult = "applied" | "stale";

/** Принять заказ из TS (ответ на создание, вебхук, сверка). Версия ≤ сохранённой — игнор. */
export async function applyTsOrder(o: TsOrder): Promise<ApplyResult> {
  let res: ApplyResult = "stale";
  await updateJson<OrdersFile>(FILES.orders, {}, (cur) => {
    const key = o.siteOrderId || `ts-${o.id}`;
    const prev = cur[key];
    if (prev?.order && o.version <= prev.version) return cur;
    res = "applied";
    cur[key] = {
      siteOrderId: key,
      link: "acked",
      tsId: o.id,
      version: o.version,
      status: STAGE_TO_STATUS[o.stage.code] ?? o.status,
      stageCode: o.stage.code,
      stageName: o.stage.name,
      error: o.cancelReason,
      unavailable: prev?.unavailable,
      order: o,
      updatedAt: new Date().toISOString(),
    };
    return cur;
  });
  return res;
}

/** offer.unavailable: пометить открытые заказы с этими позициями */
export function markUnavailable(ids: string[], tsOrderIds: number[]): Promise<number> {
  let n = 0;
  const set = new Set(ids);
  return updateJson<OrdersFile>(FILES.orders, {}, (cur) => {
    for (const s of Object.values(cur)) {
      const hit = s.order?.lines.filter((l) => set.has(l.goodsId)).map((l) => l.goodsId) ?? [];
      if (hit.length || (s.tsId !== undefined && tsOrderIds.includes(s.tsId))) {
        s.unavailable = Array.from(new Set([...(s.unavailable ?? []), ...(hit.length ? hit : ids)]));
        s.updatedAt = new Date().toISOString();
        n++;
      }
    }
    return cur;
  }).then(() => n);
}

// ---------- Записи на монтаж (главный — сайт; TS присылает подтверждение/перенос) ----------

type BookingsFile = Record<string, TsBooking>;
export const getTsBookings = () => readJson<BookingsFile>(FILES.bookings, {});

export async function applyTsBooking(b: TsBooking): Promise<ApplyResult> {
  let res: ApplyResult = "stale";
  await updateJson<BookingsFile>(FILES.bookings, {}, (cur) => {
    if (cur[b.id] && b.version <= cur[b.id].version) return cur;
    cur[b.id] = b;
    res = "applied";
    return cur;
  });
  return res;
}
