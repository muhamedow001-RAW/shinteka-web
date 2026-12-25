// Контракт API v1 сайт ↔ Tires Sync: пути, заголовки, лимиты, типы запросов/ответов.
// Без сетевых вызовов. Описание и сценарии — docs/integration-tires-sync.md (п. 3–4).
import type {
  IsoDate,
  IsoDateTime,
  TsBooking,
  TsClient,
  TsGoodsId,
  TsOffer,
  TsOrder,
  TsPoint,
  TsPointSite,
  TsTire,
} from "./types";

export const API_VERSION = "v1";
/** префикс в панели Tires Sync (добавить в AGENT_PREFIXES, panel/common.py:49) */
export const TS_API_PREFIX = "/api/site/v1";
/** адрес приёма вебхуков на сайте */
export const SITE_WEBHOOK_PATH = "/api/ts/webhook";

// ---------- Пути ----------

export const TS_ENDPOINTS = {
  // TS → сайт (чтение)
  health: { method: "GET", path: "/health" },
  catalog: { method: "GET", path: "/catalog" },
  catalogChanges: { method: "GET", path: "/catalog/changes" },
  catalogItem: { method: "GET", path: "/catalog/:id" },
  offers: { method: "GET", path: "/offers" },
  points: { method: "GET", path: "/points" },
  order: { method: "GET", path: "/orders/:id" },
  orderChanges: { method: "GET", path: "/orders/changes" },
  // сайт → TS (запись)
  orderQuote: { method: "POST", path: "/orders/quote" },
  orderCreate: { method: "POST", path: "/orders" },
  orderUpdate: { method: "PATCH", path: "/orders/:id" },
  orderCancel: { method: "POST", path: "/orders/:id/cancel" },
  orderConfirmChange: { method: "POST", path: "/orders/:id/confirm-change" },
  // журнал уведомлений покупателю (SMS, Telegram, Макс, звонок менеджера) — виден в панели TS (владелец 05.12)
  orderNotices: { method: "POST", path: "/orders/:id/notices" },
  // заявка «Перезвоните мне» → задача менеджеру в панели TS (владелец 07.12)
  callbackCreate: { method: "POST", path: "/callbacks" },
  // заявка «Стать партнёром» → лид в панели «B2B-клиенты» (бриф владельца 07.12)
  leadCreate: { method: "POST", path: "/leads" },
  bookingCreate: { method: "POST", path: "/bookings" },
  bookingUpdate: { method: "PATCH", path: "/bookings/:id" },
  bookingDelete: { method: "DELETE", path: "/bookings/:id" },
  pointCreate: { method: "POST", path: "/points" },
  pointSiteUpdate: { method: "PUT", path: "/points/:id/site" },
  clientUpsert: { method: "POST", path: "/clients" },
  webhook: { method: "POST", path: "/webhook" },
} as const;

export type TsEndpointName = keyof typeof TS_ENDPOINTS;

// ---------- Заголовки и подпись ----------

export const HEADERS = {
  auth: "Authorization", // "Bearer <ключ>"; в TS хранится только sha256
  idempotencyKey: "Idempotency-Key", // UUID на каждый POST создания
  ifMatch: "If-Match", // версия заказа/записи
  signature: "X-TS-Signature", // "t=<unix>,v1=<hex>"
  eventId: "X-TS-Event-Id", // UUID события
  requestId: "X-Request-Id",
} as const;

/** Подпись вебхука: hex(HMAC-SHA256(secret, `${t}.${rawBody}`)). Секрет у каждого направления свой. */
export const SIGNATURE = {
  algorithm: "HMAC-SHA256",
  toleranceSeconds: 300,
  format: "t=<unix>,v1=<hex>",
} as const;

// ---------- Лимиты и повторы ----------

export const LIMITS = {
  readPerMinute: 120,
  writePerMinute: 30,
  pageMax: 500,
  idsMax: 200,
  bodyMaxBytes: 1024 * 1024,
  webhookAnswerMs: 2000,
  eventIdKeepDays: 7,
  idempotencyKeepDays: 7,
  orderLinesMax: 50, // shop_cart.MAX_LINES
  lineQtyMax: 100, // shop_cart.MAX_QTY
} as const;

/** Задержки повторов доставки, секунды: 1 м, 5 м, 30 м, 2 ч, 6 ч, 24 ч */
export const RETRY_DELAYS_S = [60, 300, 1800, 7200, 21600, 86400] as const;

/** Сверка на случай потерянных вебхуков */
export const RECONCILE = {
  ordersEveryMinutes: 15,
  fullCatalogDailyAt: "04:50", // после ночного цикла и до утреннего чтения Авито
} as const;

// ---------- Ошибки ----------

export type TsErrorCode =
  | "unauthorized"
  | "forbidden_ip"
  | "rate_limited"
  | "invalid"
  | "not_found"
  | "price_changed"
  | "out_of_stock"
  | "in_work"
  | "version_conflict"
  | "needs_manager"
  | "idempotency_mismatch"
  | "busy"; // sqlite занят — повторить

export interface TsError {
  error: TsErrorCode;
  message: string;
  /** для version_conflict — текущее состояние; для price_changed — новые цены */
  current?: TsOrder | TsBooking;
  offers?: TsOffer[];
}

export const ERROR_STATUS: Record<TsErrorCode, number> = {
  unauthorized: 401,
  forbidden_ip: 403,
  rate_limited: 429,
  invalid: 400,
  not_found: 404,
  price_changed: 409,
  out_of_stock: 409,
  in_work: 409,
  version_conflict: 409,
  needs_manager: 202,
  idempotency_mismatch: 422,
  busy: 503,
};

// ---------- Чтение ----------

export interface HealthResponse {
  ok: boolean;
  rev: number;
  cycleAt: IsoDateTime;
  stockAt: IsoDateTime;
  outboxPending: number;
}

export interface CatalogQuery {
  cursor?: string;
  limit?: number;
}
export interface CatalogResponse {
  items: TsTire[];
  /** номера позиций, не прошедших проверку схемой (считает сайт, в ответе TS их нет) */
  skipped?: string[];
  nextCursor: string | null;
  rev: number;
}

/** since_rev предпочтительнее; updated_since — запасной вариант */
export interface CatalogChangesQuery {
  sinceRev?: number;
  updatedSince?: IsoDateTime;
  limit?: number;
  cursor?: string;
}
export interface CatalogChangesResponse {
  items: TsTire[];
  skipped?: string[];
  removed: TsGoodsId[];
  nextCursor: string | null;
  rev: number;
}

export interface OffersQuery {
  ids: TsGoodsId[];
}
export type OffersResponse = TsOffer[];

export type PointsResponse = TsPoint[];

export interface OrderChangesQuery {
  sinceRev: number;
  limit?: number;
}
export interface OrderChangesResponse {
  orders: TsOrder[];
  rev: number;
}

// ---------- Запись: заказы ----------

export interface CartLineInput {
  goodsId: TsGoodsId;
  qty: number;
}

export interface QuoteRequest {
  lines: CartLineInput[];
  pointId?: number;
}
export interface QuoteResponse {
  lines: { goodsId: TsGoodsId; qty: number; price: number; available: boolean; maxQty: number }[];
  total: number;
  /** ближайшая дата готовности на точке */
  readyDate?: IsoDate;
}

export interface CreateOrderRequest {
  siteOrderId: string;
  lines: CartLineInput[];
  /** сумма, которую видел клиент; не совпала — 409 price_changed */
  expectedTotal: number;
  client: TsClient;
  way: "point" | "delivery";
  pointId?: number;
  delivery?: { city: string; street: string; house: string; recipient: string; recipientPhone: string; driverNote?: string };
  wishDate?: IsoDate;
  wishTime?: string;
  comment?: string;
  withMounting: boolean;
  bookingId?: string;
  /** метка тестового заказа (не уходит поставщику) */
  test?: boolean;
}
export interface CreateOrderResponse {
  order: TsOrder;
  /** true — ответ на повтор того же Idempotency-Key */
  replayed: boolean;
}

/** PATCH /orders/:id, заголовок If-Match: version */
export interface UpdateOrderRequest {
  pointId?: number;
  wishDate?: IsoDate;
  wishTime?: string;
  client?: Partial<TsClient>;
  comment?: string;
}
export interface UpdateOrderResponse {
  order: TsOrder;
  /** true — после «Заказ оформлен» правка ушла менеджеру (202 needs_manager) */
  pendingManager: boolean;
}

export interface CancelOrderRequest {
  reason: string;
}

/** Что и когда сообщили покупателю: канал, статус для покупателя, доставлено ли. Без текста, имени и телефона. */
export interface OrderNotice {
  channel: "sms" | "tg" | "max" | "call";
  /** статус для покупателя: accepted | processing | ready | shipped | done | cancelled */
  status: string;
  delivered: boolean;
  at: string; // ISO
}
/** Заявка на обратный звонок: в панели TS — задача менеджеру с уведомлением */
export interface CallbackCreateRequest {
  siteId: string;
  phone: string;
  name?: string;
  /** что хотел уточнить клиент */
  comment?: string;
  /** когда удобно: asap | morning | day | evening */
  when: string;
  /** оставлена ночью — перезвонить утром */
  night: boolean;
  page?: string;
  createdAt: string; // ISO
}
/** Заявка партнёра: лид в «B2B-клиенты» */
export interface LeadCreateRequest {
  siteId: string;
  name: string;
  phone: string;
  /** название точки и адрес */
  address: string;
  /** sell — продаёт без склада, pickup — пункт выдачи, refer — передаёт клиентов */
  formats: string[];
  comment?: string;
  createdAt: string; // ISO
}
export interface CallbackCreateResponse {
  ok: true;
  /** номер задачи в TS; повтор с тем же siteId возвращает ту же задачу */
  id: number;
}
export interface OrderNoticesRequest {
  siteOrderId: string;
  notices: OrderNotice[];
}
export interface OrderNoticesResponse {
  ok: true;
  /** сколько записей в журнале заказа после приёма (повтор с тем же at+channel не дублируется) */
  count: number;
}
export interface CancelOrderResponse {
  order: TsOrder;
}

export interface ConfirmChangeRequest {
  version: number;
  accept: boolean;
  comment?: string;
}

// ---------- Запись: записи на монтаж, точки, клиенты ----------

export type CreateBookingRequest = Omit<TsBooking, "tsId" | "version" | "status" | "createdAt" | "updatedAt">;
export interface BookingResponse {
  booking: TsBooking;
  replayed?: boolean;
}
export type UpdateBookingRequest = Partial<Pick<TsBooking, "pointId" | "date" | "time" | "minutes" | "services" | "comment" | "status">>;

/** новая точка из админки сайта: в TS создаётся «не для выдачи», пока менеджер не впишет адрес доставки поставщика */
export interface CreatePointRequest {
  name: string;
  address: string;
  hours: string;
  mapUrl?: string;
  managerName?: string;
  managerPhone?: string;
  site: TsPointSite;
}
export type PutPointSiteRequest = TsPointSite;
export interface PointResponse {
  point: TsPoint;
}

export type UpsertClientRequest = TsClient;
export interface UpsertClientResponse {
  client: Required<Pick<TsClient, "id">> & TsClient;
  created: boolean;
}

// ---------- Ответ на вебхук ----------

export interface WebhookAck {
  ok: true;
  /** событие уже было (тот же X-TS-Event-Id) */
  duplicate?: boolean;
  receivedAt: IsoDateTime;
}
