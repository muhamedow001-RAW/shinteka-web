import "server-only";
import { refreshCustomerStatus } from "../order-notify";
import type { TsEvent } from "../tires-sync/types";
import { deltaSync, errText, markOffersUnavailable, readCatalogFile, upsertPoint } from "./catalog";
import { journal, setSeen } from "./events";
import { applyTsBooking, applyTsOrder, markUnavailable } from "./orders";

// Применение вебхука TS → сайт. Вызывается после ответа (after() в route.ts). Порядок — по version/rev:
// старые события игнорируются, поэтому повтор и перестановка безопасны.

export type ApplyOutcome = "applied" | "ignored";

export async function applyWebhookEvent(e: TsEvent): Promise<ApplyOutcome> {
  let outcome: ApplyOutcome = "ignored";
  let detail = "";
  try {
    switch (e.type) {
      case "catalog.changed": {
        const local = await readCatalogFile();
        if (e.data.rev <= local.rev) {
          detail = `rev ${e.data.rev} ≤ ${local.rev}`;
          break;
        }
        const r = await deltaSync();
        outcome = "applied";
        detail = `${r.mode} rev ${r.rev}, изменено ${r.changed}, снято ${r.removed}`;
        break;
      }
      case "offer.unavailable": {
        const n = await markOffersUnavailable(e.data.ids);
        const m = await markUnavailable(e.data.ids, e.data.orderIds);
        outcome = "applied";
        detail = `позиций ${n}, заказов ${m}`;
        break;
      }
      case "order.updated":
      case "order.cancelled": {
        const r = await applyTsOrder(e.data);
        if (r === "applied" && e.data.siteOrderId) void refreshCustomerStatus(e.data.siteOrderId).catch(() => undefined);
        outcome = r === "applied" ? "applied" : "ignored";
        detail = `заказ ${e.data.siteOrderId || e.data.id} v${e.data.version} ${e.data.stage.code}${r === "stale" ? " (старая версия)" : ""}`;
        break;
      }
      case "point.updated":
        await upsertPoint(e.data);
        outcome = "applied";
        detail = `точка ${e.data.id}`;
        break;
      case "point.deleted":
        await upsertPoint({ id: e.data.id, deleted: true });
        outcome = "applied";
        detail = `точка ${e.data.id}`;
        break;
      case "booking.updated": {
        const r = await applyTsBooking(e.data);
        outcome = r === "applied" ? "applied" : "ignored";
        detail = `запись ${e.data.id} v${e.data.version} ${e.data.status}`;
        break;
      }
    }
    await setSeen(e.id, outcome);
    await journal({ kind: "webhook", type: e.type, ref: e.id, result: outcome, detail });
    return outcome;
  } catch (err) {
    // статус error: повтор того же id от TS применится заново
    await setSeen(e.id, "error");
    await journal({ kind: "error", type: e.type, ref: e.id, result: "error", detail: errText(err) });
    throw err;
  }
}
