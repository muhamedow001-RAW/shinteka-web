import "server-only";
// Точка входа синхронизации с Tires Sync. Подключение — docs/integration-site-side.md.
export { CATALOG_TAG, POINTS_TAG, catalogSource, deltaSync, fullSync, getCatalog, getTsPoints, readCatalogFile, syncOrders } from "./catalog";
export { cancelFromAdmin, enqueueBooking, enqueueCancel, enqueueNotices, enqueueOrder, flushOutbox, getOutbox, ordersLive } from "./outbox";
export { applyWebhookEvent } from "./webhook";
export { getTsBookings, getTsOrderState, getTsOrders, type TsLinkStatus, type TsOrderState } from "./orders";
export { getJournal } from "./events";
export { isStale, readStockAt, stockText } from "./freshness";
export { STATUS_NAME, mapCatalog, mapOffer, orderToTsRequest } from "./map";
