import "server-only";
import { deltaSync, errText, fullSync, syncOrders } from "./catalog";
import { journal } from "./events";
import { warmPhotos } from "../photos";
import { checkStock, trackSync } from "./freshness";
import { flushOutbox } from "./outbox";
import { requestSiteRevalidate } from "./site-revalidate";

/**
 * Обмен с Tires Sync изнутри сервера сайта (CATALOG_SOURCE=ts): сразу после старта и дальше каждые
 * TS_SYNC_MINUTES (по умолчанию 15) — дельта каталога, статусы заказов, очередь исходящих; раз в сутки — полный каталог.
 * Отдельный cron не нужен (ручка /api/ts/sync остаётся для ручного запуска). Выключить — TS_SYNC_MINUTES=0.
 * Каталог изменился → сброс кеша витрины через /api/revalidate/ (вне запроса revalidatePath не работает).
 */
let started = false;

export interface TickState {
  lastFull: number;
}

/** Один проход обмена. Возвращает, сбрасывался ли кеш витрины. */
export async function syncTick(state: TickState, now = Date.now()): Promise<{ revalidated: boolean }> {
  let revalidated = false;
  try {
    const full = now - state.lastFull > 24 * 3600e3;
    const res = await (full ? fullSync() : deltaSync());
    if (res.mode === "full") state.lastFull = now;
    await trackSync(true).catch(() => {});
    if (res.changed > 0 || res.removed > 0) {
      const r = await requestSiteRevalidate();
      revalidated = r.ok;
      if (!r.ok) await journal({ kind: "error", type: "revalidate", result: "error", detail: r.detail }).catch(() => {});
    }
  } catch (e) {
    await journal({ kind: "error", type: "syncLoop", result: "error", detail: errText(e) }).catch(() => {});
    await trackSync(false).catch(() => {});
  }
  await syncOrders().catch(() => {});
  await flushOutbox().catch(() => {});
  await checkStock().catch(() => {});
  return { revalidated };
}

export function startTsSyncLoop() {
  if (started) return;
  started = true;
  const minutes = Number(process.env.TS_SYNC_MINUTES ?? 15);
  if (!(minutes > 0)) return;
  const state: TickState = { lastFull: 0 };
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await syncTick(state);
      await warmPhotos().catch(() => {}); // фото — после заказов и цен: они не должны ждать картинок
    } finally {
      running = false;
    }
  };
  setTimeout(tick, 5_000).unref?.();
  setInterval(tick, minutes * 60_000).unref?.();
}
