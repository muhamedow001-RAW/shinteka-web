import "server-only";
import { deltaSync, errText, fullSync, syncOrders } from "./catalog";
import { journal } from "./events";
import { flushOutbox } from "./outbox";

/**
 * Обмен с Tires Sync изнутри сервера сайта (CATALOG_SOURCE=ts): сразу после старта и дальше каждые
 * TS_SYNC_MINUTES (по умолчанию 15) — дельта каталога, статусы заказов, очередь исходящих; раз в сутки — полный каталог.
 * Отдельный cron не нужен (ручка /api/ts/sync остаётся для ручного запуска). Выключить — TS_SYNC_MINUTES=0.
 */
let started = false;

export function startTsSyncLoop() {
  if (started) return;
  started = true;
  const minutes = Number(process.env.TS_SYNC_MINUTES ?? 15);
  if (!(minutes > 0)) return;
  let lastFull = 0;
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const full = Date.now() - lastFull > 24 * 3600e3;
      await (full ? fullSync() : deltaSync());
      if (full) lastFull = Date.now();
    } catch (e) {
      await journal({ kind: "error", type: "syncLoop", result: "error", detail: errText(e) }).catch(() => {});
    }
    await syncOrders().catch(() => {});
    await flushOutbox().catch(() => {});
    running = false;
  };
  setTimeout(tick, 5_000).unref?.();
  setInterval(tick, minutes * 60_000).unref?.();
}
