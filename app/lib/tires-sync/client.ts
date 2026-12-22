import "server-only";
import { randomUUID } from "node:crypto";
import type { z } from "zod";
import {
  ERROR_STATUS,
  HEADERS,
  LIMITS,
  TS_API_PREFIX,
  TS_ENDPOINTS,
  type CancelOrderRequest,
  type OrderNoticesRequest,
  type CallbackCreateRequest,
  type LeadCreateRequest,
  type CatalogChangesQuery,
  type CatalogQuery,
  type ConfirmChangeRequest,
  type CreateBookingRequest,
  type CreateOrderRequest,
  type CreatePointRequest,
  type PutPointSiteRequest,
  type QuoteRequest,
  type TsEndpointName,
  type TsError,
  type TsErrorCode,
  type UpdateBookingRequest,
  type UpdateOrderRequest,
  type UpsertClientRequest,
} from "./contract";
import {
  BookingRespSchema,
  CancelOrderSchema,
  CatalogChangesSchema,
  CatalogSchema,
  CreateOrderSchema,
  HealthSchema,
  OffersSchema,
  OrderChangesSchema,
  OrderEnvelopeSchema,
  OrderNoticesSchema,
  CallbackCreateSchema,
  PointRespSchema,
  PointsSchema,
  QuoteSchema,
  TsErrorSchema,
  TsOrderSchema,
  TsTireSchema,
  UpdateOrderSchema,
  UpsertClientSchema,
} from "./schemas";
import { signBody } from "./signature";
import type { SiteEvent } from "./types";

// Клиент API Tires Sync v1 (docs/integration-tires-sync.md, п. 3). Только сервер: ключ из env.
// TS_API_URL — адрес панели без префикса (клиент сам добавляет /api/site/v1), TS_API_KEY — Bearer.

export class TsApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: TsErrorCode | "network" | "timeout" | "bad_response" | "not_configured",
    message: string,
    public readonly body?: TsError,
  ) {
    super(message);
    this.name = "TsApiError";
  }
  /** повторять ли позже (очередь): сеть, таймаут, 429, 5xx */
  get retryable(): boolean {
    return this.code === "network" || this.code === "timeout" || this.status === 429 || this.status >= 500;
  }
}

export interface TsConfig {
  baseUrl: string;
  apiKey: string;
  timeoutMs: number;
  retries: number;
}

export function tsConfig(): TsConfig | null {
  const url = process.env.TS_API_URL?.trim();
  const key = process.env.TS_API_KEY?.trim();
  if (!url || !key) return null;
  return {
    baseUrl: url.replace(/\/+$/, "") + TS_API_PREFIX,
    apiKey: key,
    timeoutMs: clampInt(process.env.TS_TIMEOUT_MS, 10_000, 1000, 60_000),
    retries: clampInt(process.env.TS_RETRIES, 3, 0, 6),
  };
}

function clampInt(v: string | undefined, def: number, min: number, max: number) {
  const n = Number(v);
  return Number.isFinite(n) && v !== undefined && v !== "" ? Math.min(max, Math.max(min, Math.round(n))) : def;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Экспоненциальная пауза с полным джиттером: 0..base·2^attempt, не больше 8 с; Retry-After важнее. */
export function backoffMs(attempt: number, retryAfter?: string | null, baseMs = 400): number {
  const ra = retryAfter ? Number(retryAfter) : NaN;
  if (Number.isFinite(ra) && ra >= 0) return Math.min(ra * 1000, 30_000);
  return Math.floor(Math.random() * Math.min(8000, baseMs * 2 ** attempt)) + 50;
}

interface CallOpts {
  params?: Record<string, string | number>;
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  idempotencyKey?: string;
  ifMatch?: number;
  /** переопределить число повторов (очередь сама повторяет позже) */
  retries?: number;
}

interface Raw {
  status: number;
  json: unknown;
}

async function rawCall(name: TsEndpointName, o: CallOpts = {}): Promise<Raw> {
  const cfg = tsConfig();
  if (!cfg) throw new TsApiError(0, "not_configured", "TS_API_URL / TS_API_KEY не заданы");
  const ep = TS_ENDPOINTS[name];
  let path: string = ep.path;
  for (const [k, v] of Object.entries(o.params ?? {})) path = path.replace(`:${k}`, encodeURIComponent(String(v)));
  const url = new URL(cfg.baseUrl + path);
  for (const [k, v] of Object.entries(o.query ?? {})) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));

  const headers: Record<string, string> = {
    [HEADERS.auth]: `Bearer ${cfg.apiKey}`,
    Accept: "application/json",
    [HEADERS.requestId]: randomUUID(),
  };
  let body: string | undefined;
  if (o.body !== undefined) {
    body = JSON.stringify(o.body);
    if (Buffer.byteLength(body) > LIMITS.bodyMaxBytes) throw new TsApiError(0, "invalid", "тело запроса больше 1 МБ");
    headers["Content-Type"] = "application/json";
  }
  // один ключ на все повторы этого вызова: TS вернёт тот же ответ, дубля заказа не будет
  if (ep.method === "POST" || ep.method === "PATCH") headers[HEADERS.idempotencyKey] = o.idempotencyKey ?? randomUUID();
  if (o.ifMatch !== undefined) headers[HEADERS.ifMatch] = String(o.ifMatch);

  const retries = o.retries ?? cfg.retries;
  let lastErr: TsApiError | null = null;
  let retryAfter: string | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await sleep(backoffMs(attempt - 1, retryAfter));
    retryAfter = null;
    let res: Response;
    try {
      res = await fetch(url, { method: ep.method, headers, body, signal: AbortSignal.timeout(cfg.timeoutMs), cache: "no-store" });
    } catch (e) {
      const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
      lastErr = new TsApiError(0, timeout ? "timeout" : "network", timeout ? "TS не ответил вовремя" : "TS недоступен");
      continue;
    }
    const text = await res.text().catch(() => "");
    if (text.length > 20 * LIMITS.bodyMaxBytes) throw new TsApiError(res.status, "bad_response", "слишком большой ответ TS");
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    if (res.ok) return { status: res.status, json };
    const parsed = TsErrorSchema.safeParse(json);
    const code: TsApiError["code"] = parsed.success ? parsed.data.error : codeByStatus(res.status);
    lastErr = new TsApiError(res.status, code, parsed.success ? parsed.data.message : `HTTP ${res.status}`, parsed.success ? parsed.data : undefined);
    if (!lastErr.retryable) throw lastErr;
    retryAfter = res.headers.get("retry-after");
  }
  throw lastErr ?? new TsApiError(0, "network", "TS недоступен");
}

function codeByStatus(status: number): TsApiError["code"] {
  const hit = (Object.entries(ERROR_STATUS) as [TsErrorCode, number][]).find(([, s]) => s === status);
  return hit ? hit[0] : status >= 500 ? "busy" : "bad_response";
}

function parse<S extends z.ZodTypeAny>(schema: S, raw: Raw, what: string): z.infer<S> {
  const r = schema.safeParse(raw.json);
  if (!r.success) {
    // в журнал — чем именно ответ не сошёлся: пустой/не JSON (страница входа, выкладка TS) или поле схемы
    const hint = raw.json === undefined || raw.json === null || typeof raw.json !== "object"
      ? "не JSON"
      : r.error.issues.slice(0, 2).map((i) => `${i.path.join(".") || "корень"}: ${i.message}`).join("; ");
    throw new TsApiError(raw.status, "bad_response", `TS вернул неожиданный ответ (${what}; HTTP ${raw.status}; ${hint})`);
  }
  return r.data;
}

async function call<S extends z.ZodTypeAny>(name: TsEndpointName, schema: S, o?: CallOpts): Promise<z.infer<S>> {
  return parse(schema, await rawCall(name, o), name);
}

// ---------- Чтение ----------

export const ts = {
  health: () => call("health", HealthSchema),

  /** одна страница полного каталога */
  catalog: (q: CatalogQuery = {}) =>
    call("catalog", CatalogSchema, { query: { cursor: q.cursor, limit: Math.min(q.limit ?? LIMITS.pageMax, LIMITS.pageMax) } }),

  /** дельта: since_rev предпочтительнее, updated_since — запасной */
  catalogChanges: (q: CatalogChangesQuery) =>
    call("catalogChanges", CatalogChangesSchema, {
      query: { since_rev: q.sinceRev, updated_since: q.updatedSince, cursor: q.cursor, limit: Math.min(q.limit ?? LIMITS.pageMax, LIMITS.pageMax) },
    }),

  catalogItem: (id: string) => call("catalogItem", TsTireSchema, { params: { id } }),

  offers: (ids: string[]) => {
    if (ids.length > LIMITS.idsMax) throw new TsApiError(0, "invalid", `не больше ${LIMITS.idsMax} id`);
    return call("offers", OffersSchema, { query: { ids: ids.join(",") } });
  },

  points: () => call("points", PointsSchema),

  order: (id: number) => call("order", TsOrderSchema, { params: { id } }),

  orderChanges: (sinceRev: number, limit = LIMITS.pageMax) =>
    call("orderChanges", OrderChangesSchema, { query: { since_rev: sinceRev, limit: Math.min(limit, LIMITS.pageMax) } }),

  // ---------- Запись ----------

  quote: (req: QuoteRequest) => call("orderQuote", QuoteSchema, { body: req }),

  /** создать заказ; idempotencyKey хранить в очереди — повтор с тем же ключом не создаст дубль */
  createOrder: (req: CreateOrderRequest, idempotencyKey: string, retries?: number) =>
    call("orderCreate", CreateOrderSchema, { body: req, idempotencyKey, retries }),

  /** правка клиента; 202 needs_manager → pendingManager: true */
  updateOrder: async (id: number, version: number, req: UpdateOrderRequest, idempotencyKey?: string) => {
    const raw = await rawCall("orderUpdate", { params: { id }, body: req, ifMatch: version, idempotencyKey });
    const ok = UpdateOrderSchema.safeParse(raw.json);
    if (ok.success) return ok.data;
    const env = OrderEnvelopeSchema.safeParse(raw.json); // 202 с телом {order}
    if (raw.status === 202 && env.success) return { order: env.data.order, pendingManager: true };
    const err = TsErrorSchema.safeParse(raw.json); // 202 с телом ошибки needs_manager
    if (raw.status === 202 && err.success && err.data.current && "siteOrderId" in err.data.current)
      return { order: err.data.current, pendingManager: true };
    throw new TsApiError(raw.status, "bad_response", "TS вернул неожиданный ответ (orderUpdate)");
  },

  cancelOrder: (id: number, req: CancelOrderRequest, idempotencyKey?: string, retries?: number) =>
    call("orderCancel", CancelOrderSchema, { params: { id }, body: req, idempotencyKey, retries }),

  /** журнал уведомлений покупателю → панель TS */
  addOrderNotices: (id: number, req: OrderNoticesRequest, idempotencyKey?: string, retries?: number) =>
    call("orderNotices", OrderNoticesSchema, { params: { id }, body: req, idempotencyKey, retries }),

  /** заявка «Перезвоните мне» → задача менеджеру в панели TS */
  createCallback: (req: CallbackCreateRequest, idempotencyKey?: string, retries?: number) =>
    call("callbackCreate", CallbackCreateSchema, { body: req, idempotencyKey, retries }),

  /** заявка партнёра → лид в «B2B-клиенты»; ответ того же вида, что у /callbacks: { ok, id } */
  createLead: (req: LeadCreateRequest, idempotencyKey?: string, retries?: number) =>
    call("leadCreate", CallbackCreateSchema, { body: req, idempotencyKey, retries }),

  confirmChange: (id: number, req: ConfirmChangeRequest, idempotencyKey?: string) =>
    call("orderConfirmChange", OrderEnvelopeSchema, { params: { id }, body: req, idempotencyKey }),

  createBooking: (req: CreateBookingRequest, idempotencyKey: string, retries?: number) =>
    call("bookingCreate", BookingRespSchema, { body: req, idempotencyKey, retries }),

  updateBooking: (id: string, version: number, req: UpdateBookingRequest, idempotencyKey?: string) =>
    call("bookingUpdate", BookingRespSchema, { params: { id }, body: req, ifMatch: version, idempotencyKey }),

  deleteBooking: (id: string, version: number) => rawCall("bookingDelete", { params: { id }, ifMatch: version }).then(() => true),

  createPoint: (req: CreatePointRequest, idempotencyKey?: string) => call("pointCreate", PointRespSchema, { body: req, idempotencyKey }),

  putPointSite: (id: number, req: PutPointSiteRequest) => call("pointSiteUpdate", PointRespSchema, { params: { id }, body: req }),

  upsertClient: (req: UpsertClientRequest, idempotencyKey?: string) => call("clientUpsert", UpsertClientSchema, { body: req, idempotencyKey }),

  /** событие сайт → TS (подпись секретом TS_SITE_WEBHOOK_SECRET) */
  sendSiteEvent: async (event: SiteEvent) => {
    const secret = process.env.TS_SITE_WEBHOOK_SECRET;
    const cfg = tsConfig();
    if (!secret || !cfg) throw new TsApiError(0, "not_configured", "TS_SITE_WEBHOOK_SECRET не задан");
    const body = JSON.stringify(event);
    const res = await fetch(cfg.baseUrl + TS_ENDPOINTS.webhook.path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [HEADERS.auth]: `Bearer ${cfg.apiKey}`,
        [HEADERS.signature]: signBody(secret, body),
        [HEADERS.eventId]: event.id,
      },
      body,
      signal: AbortSignal.timeout(cfg.timeoutMs),
    }).catch(() => null);
    if (!res) throw new TsApiError(0, "network", "TS недоступен");
    if (!res.ok) throw new TsApiError(res.status, codeByStatus(res.status), `HTTP ${res.status}`);
    return true;
  },
};

export type TsClient = typeof ts;
