import "server-only";
import { notify } from "../notify";
import { refreshCustomerStatus } from "../order-notify";
import { revalidatePath } from "next/cache";
import { catalog } from "../catalog";
import { freshTsCatalog } from "../catalog-source";
import { rememberLandings } from "../landings-seen";
import { rememberModels } from "../models-seen";
import type { Tire } from "../types";
import { LIMITS } from "../tires-sync/contract";
import { ts } from "../tires-sync/client";
import type { TsPoint, TsTire } from "../tires-sync/types";
import { journal } from "./events";
import { FILES, readJson, updateJson, withLock, writeJson } from "./files";
import { applyTsOrder } from "./orders";

// Локальная копия каталога TS (app/data/ts-catalog.json + rev) и переключатель источника CATALOG_SOURCE=demo|ts.

export const CATALOG_TAG = "ts-catalog";
export const POINTS_TAG = "ts-points";

export interface CatalogFile {
  rev: number;
  fullAt: string | null;
  deltaAt: string | null;
  items: Record<string, TsTire>;
}
interface StateFile {
  ordersRev: number;
  ordersAt: string | null;
  lastError?: string;
}

const EMPTY: CatalogFile = { rev: 0, fullAt: null, deltaAt: null, items: {} };
/** защита от бесконечной пагинации при ошибке TS */
const MAX_PAGES = 1000;

export const catalogSource = (): "demo" | "ts" => (process.env.CATALOG_SOURCE === "ts" ? "ts" : "demo");

export const readCatalogFile = () => readJson<CatalogFile>(FILES.catalog, EMPTY);
export const getTsPoints = () => readJson<TsPoint[]>(FILES.points, []);
const readState = () => readJson<StateFile>(FILES.state, { ordersRev: 0, ordersAt: null });


/** Каталог для страниц: demo → lib/catalog; ts → локальная копия TS (lib/catalog-source.ts) */
export async function getCatalog(): Promise<Tire[]> {
  return catalog();
}

function revalidate(tag: string) {
  void tag;
  try {
    revalidatePath("/", "layout");
  } catch {
    // вызов вне запроса Next (скрипт) — страницы обновятся при следующей сборке/запросе
  }
}

/** Запомнить модели каталога: когда модель уйдёт из выгрузки, её страница останется. Сбой памяти обмену не мешает. */
async function remember() {
  try {
    const list = freshTsCatalog();
    if (list) {
      rememberModels(list);
      rememberLandings(list);
      // дата изменения страниц для карты сайта — сразу после обмена, а не когда робот запросит карту
      const [{ landingPaths }, { stampLastmod }] = await Promise.all([import("@/app/sitemap"), import("../lastmod")]);
      stampLastmod(landingPaths());
    }
  } catch (e) {
    await journal({ kind: "error", type: "rememberModels", result: "error", detail: errText(e) }).catch(() => {});
  }
}

export interface SyncResult {
  mode: "full" | "delta";
  rev: number;
  changed: number;
  removed: number;
  total: number;
}

// Один синк за раз: вебхук и cron не запускают две загрузки параллельно.
const syncLock = <T>(fn: () => Promise<T>) => withLock("ts-sync", fn);

/** Позиции, которые не удалось прочитать: их на сайте нет, причину ищем в выгрузке */
async function noteSkipped(ids: string[]) {
  if (ids.length) await journal({ kind: "error", type: "catalog.item", result: "error", detail: `пропущено позиций: ${ids.length} (${ids.slice(0, 5).join(", ")})` });
}

/** Полная загрузка каталога и точек. Заменяет локальную копию целиком. */
export function fullSync(): Promise<SyncResult> {
  return syncLock(async () => {
    try {
      const items: Record<string, TsTire> = {};
      const skipped: string[] = [];
      let cursor: string | undefined;
      let rev = 0;
      for (let page = 0; page < MAX_PAGES; page++) {
        const r = await ts.catalog({ cursor, limit: LIMITS.pageMax });
        for (const t of r.items) items[t.id] = t;
        skipped.push(...(r.skipped ?? []));
        // rev — самый ранний: что изменилось, пока грузились страницы, придёт следующей дельтой, а не пропадёт
        rev = page === 0 ? r.rev : Math.min(rev, r.rev);
        if (!r.nextCursor) break;
        cursor = r.nextCursor;
      }
      // пустой каталог при живой копии — сбой на той стороне, а не распродажа: витрину не обнуляем
      const had = Object.keys((await readCatalogFile()).items).length;
      if (had > 0 && Object.keys(items).length === 0) throw new Error(`Tires Sync вернул пустой каталог, оставляем прежние ${had} позиций`);
      const points = await ts.points();
      const now = new Date().toISOString();
      await writeJson(FILES.points, points);
      await updateJson<CatalogFile>(FILES.catalog, EMPTY, () => ({ rev, fullAt: now, deltaAt: now, items }));
      await remember();
      revalidate(CATALOG_TAG);
      revalidate(POINTS_TAG);
      const total = Object.keys(items).length;
      await noteSkipped(skipped);
      // резкое сокращение принимаем (так бывало законно), но владелец должен об этом узнать
      if (had >= 100 && total < had / 2) {
        await journal({ kind: "error", type: "fullSync", result: "error", detail: `каталог сократился: было ${had}, стало ${total}` });
        await notify(`Каталог на сайте резко сократился: было ${had} позиций, стало ${total}. Проверьте выгрузку на сайт в Tires Sync.`);
      }
      await journal({ kind: "sync", type: "fullSync", result: "ok", detail: `rev ${rev}, позиций ${total}, точек ${points.length}` });
      return { mode: "full" as const, rev, changed: total, removed: 0, total };
    } catch (e) {
      await journal({ kind: "error", type: "fullSync", result: "error", detail: errText(e) });
      throw e;
    }
  });
}

/** Дельта по rev. Нет локальной копии или TS не может дать дельту (400/404/410) → полная загрузка. */
export async function deltaSync(): Promise<SyncResult> {
  const local = await readCatalogFile();
  if (!local.fullAt || local.rev === 0) return fullSync();
  let needFull = false;
  const res = await syncLock(async () => {
    try {
      const cur = await readCatalogFile();
      const changed: Record<string, TsTire> = {};
      const removed = new Set<string>();
      const skipped: string[] = [];
      let cursor: string | undefined;
      let rev = cur.rev;
      for (let page = 0; page < MAX_PAGES; page++) {
        const r = await ts.catalogChanges({ sinceRev: cur.rev, cursor, limit: LIMITS.pageMax });
        for (const t of r.items) {
          changed[t.id] = t;
          removed.delete(t.id);
        }
        skipped.push(...(r.skipped ?? []));
        // непонятную позицию снимаем: старая цена хуже, чем её отсутствие
        for (const id of [...r.removed, ...(r.skipped ?? [])]) {
          removed.add(id);
          delete changed[id];
        }
        rev = page === 0 ? r.rev : Math.min(rev, r.rev);
        if (!r.nextCursor) break;
        cursor = r.nextCursor;
      }
      const n = Object.keys(changed).length;
      if (n === 0 && removed.size === 0 && rev === cur.rev) return { mode: "delta" as const, rev, changed: 0, removed: 0, total: Object.keys(cur.items).length };
      let total = 0;
      await updateJson<CatalogFile>(FILES.catalog, EMPTY, (f) => {
        if (rev < f.rev) return f; // кто-то уже записал более свежее
        for (const [id, t] of Object.entries(changed)) if (!f.items[id] || f.items[id].rev <= t.rev) f.items[id] = t;
        for (const id of removed) delete f.items[id];
        f.rev = rev;
        f.deltaAt = new Date().toISOString();
        total = Object.keys(f.items).length;
        return f;
      });
      await remember();
      await noteSkipped(skipped);
      revalidate(CATALOG_TAG);
      await journal({ kind: "sync", type: "deltaSync", result: "ok", detail: `rev ${cur.rev}→${rev}, изменено ${n}, снято ${removed.size}` });
      return { mode: "delta" as const, rev, changed: n, removed: removed.size, total };
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 400 || status === 404 || status === 410) {
        needFull = true;
        return null;
      }
      await journal({ kind: "error", type: "deltaSync", result: "error", detail: errText(e) });
      throw e;
    }
  });
  return needFull || !res ? fullSync() : res;
}

/** Пометить позиции недоступными сразу (offer.unavailable), не дожидаясь дельты */
export async function markOffersUnavailable(ids: string[]): Promise<number> {
  let n = 0;
  await updateJson<CatalogFile>(FILES.catalog, EMPTY, (f) => {
    for (const id of ids) {
      const t = f.items[id];
      if (t && t.offer.available) {
        t.offer = { ...t.offer, available: false, reason: t.offer.reason ?? "other" };
        n++;
      }
    }
    return f;
  });
  if (n) revalidate(CATALOG_TAG);
  return n;
}

/** Точка из вебхука point.updated / point.deleted */
export async function upsertPoint(p: TsPoint | { id: number; deleted: true }): Promise<void> {
  await updateJson<TsPoint[]>(FILES.points, [], (list) => {
    const rest = list.filter((x) => x.id !== p.id);
    if ("deleted" in p) return rest;
    const prev = list.find((x) => x.id === p.id);
    if (prev && prev.updatedAt > p.updatedAt) return list; // старое событие
    return [...rest, p].sort((a, b) => a.id - b.id);
  });
  revalidate(POINTS_TAG);
  revalidate(CATALOG_TAG); // остатки по точкам зависят от списка точек
}

/** Сверка заказов: /orders/changes с прошлого rev (на случай потерянных вебхуков) */
export async function syncOrders(): Promise<{ rev: number; applied: number }> {
  return withLock("ts-orders-sync", async () => {
    const st = await readState();
    let rev = st.ordersRev;
    let applied = 0;
    for (let page = 0; page < 100; page++) {
      const r = await ts.orderChanges(rev);
      for (const o of r.orders) if ((await applyTsOrder(o)) === "applied") { applied++; if (o.siteOrderId) void refreshCustomerStatus(o.siteOrderId).catch(() => undefined); }
      if (r.rev <= rev || r.orders.length < LIMITS.pageMax) {
        rev = Math.max(rev, r.rev);
        break;
      }
      rev = r.rev;
    }
    await updateJson<StateFile>(FILES.state, { ordersRev: 0, ordersAt: null }, (s) => ({ ...s, ordersRev: rev, ordersAt: new Date().toISOString() }));
    if (applied) await journal({ kind: "sync", type: "syncOrders", result: "ok", detail: `rev ${st.ordersRev}→${rev}, обновлено ${applied}` });
    return { rev, applied };
  });
}

export const errText = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 300);
