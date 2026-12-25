// Схемы zod для ответов и вебхуков Tires Sync. Внешним данным не доверяем: всё, что пришло из сети,
// проходит через эти схемы. Лишние поля отбрасываются, неизвестные коды этапа/сезона сводятся к безопасным.
// Без "server-only": схемы чистые, их можно использовать в тестах (дорожка D).
import { z } from "zod";
import type {
  OrderNoticesResponse,
  CallbackCreateResponse,
  CancelOrderResponse,
  CatalogChangesResponse,
  CatalogResponse,
  CreateOrderResponse,
  HealthResponse,
  OrderChangesResponse,
  PointResponse,
  QuoteResponse,
  TsError,
  UpdateOrderResponse,
  UpsertClientResponse,
  BookingResponse,
} from "./contract";
import type { TsBooking, TsEvent, TsOffer, TsOrder, TsPoint, TsTire } from "./types";

const str = (max = 500) => z.string().max(max);
const money = z.number().int().min(0).max(100_000_000);
const iso = str(40);
const goodsId = z.string().min(1).max(80);

export const TsStockLineSchema = z.object({
  kind: z.enum(["supplier", "point"]),
  pointId: z.number().int().optional(),
  warehouse: str(200).optional(),
  qty: z.number().int().min(0).max(100_000),
  readyDate: str(10).optional(),
});

export const TsOfferSchema: z.ZodType<TsOffer> = z.object({
  id: goodsId,
  price: money,
  price4: money.optional(),
  totalQty: z.number().int().min(0).max(1_000_000),
  stock: z.array(TsStockLineSchema).max(200),
  available: z.boolean(),
  reason: z
    .enum(["absent_from_supplier", "low_stock", "brand_excluded", "size_excluded", "old_production", "not_enabled", "other"])
    .optional()
    .catch("other"),
});

export const TsTireSchema: z.ZodType<TsTire> = z.object({
  id: goodsId,
  article: str(120),
  brand: str(120),
  model: str(200),
  supplierName: str(500),
  title: str(500),
  width: z.number().int().min(100).max(400),
  profile: z.number().int().min(0).max(100),
  diameter: z.number().min(10).max(30),
  loadIndex: str(20),
  speedIndex: str(10),
  season: z.enum(["winter", "summer", "all", "unknown"]).catch("unknown"),
  studded: z.boolean(),
  runflat: z.boolean(),
  xl: z.boolean(),
  carType: z.enum(["", "C", "LT"]).catch("LT"), // неизвестный тип — не продаём
  homologation: str(80),
  country: str(80),
  dotYear: z.number().int().min(1990).max(2100).nullable(),
  images: z.array(z.string().max(1000)).max(30),
  description: str(5000).optional(),
  offer: TsOfferSchema,
  rev: z.number().int().min(0),
  updatedAt: iso,
});

const TsServiceSchema = z.object({
  code: str(60),
  name: str(200),
  price: money.nullable(),
  diameters: z.array(z.number()).max(30).optional(),
  minutes: z.number().int().min(0).max(1440),
});

export const TsPointSiteSchema = z.object({
  slug: z.string().max(80).regex(/^[a-z0-9-]*$/),
  visible: z.boolean(),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  phone: str(40),
  posts: z.number().int().min(0).max(50),
  slotMinutes: z.number().int().min(5).max(600),
  services: z.array(TsServiceSchema).max(100),
  note: str(1000).optional(),
});

export const TsPointSchema: z.ZodType<TsPoint> = z.object({
  id: z.number().int(),
  name: str(200),
  address: str(500),
  hours: str(200),
  mapUrl: str(1000),
  managerName: str(200),
  managerPhone: str(40),
  pickup: z.boolean(),
  whereText: str(200),
  site: TsPointSiteSchema,
  updatedAt: iso,
});

const TsClientSchema = z.object({
  id: z.number().int().optional(),
  name: str(200),
  phone: str(40),
  email: str(200).optional(),
  car: str(200).optional(),
});

const STAGES = [
  "from_point", "new", "talk", "wait", "placed", "moving", "at_point", "shipped", "done",
  "cancel", "oth", "return_agree", "return_given", "return", "custom",
] as const;
const STATUSES = ["accepted", "placed", "in_transit", "ready", "shipped", "done", "cancelled", "in_work"] as const;

export const TsOrderSchema: z.ZodType<TsOrder> = z.object({
  id: z.number().int(),
  siteOrderId: str(80),
  version: z.number().int().min(0),
  stage: z.object({ code: z.enum(STAGES).catch("custom"), name: str(200) }),
  status: z.enum(STATUSES).catch("in_work"),
  lines: z
    .array(
      z.object({
        lineId: z.number().int().optional(),
        goodsId,
        article: str(120),
        name: str(500),
        qty: z.number().int().min(0).max(1000),
        price: money,
        from: z.enum(["supplier", "point"]).catch("supplier"),
      }),
    )
    .max(200),
  total: money,
  client: TsClientSchema,
  way: z.enum(["point", "delivery"]),
  pointId: z.number().int().nullable(),
  deliveryAddress: str(1000).optional(),
  deliveryDate: str(10),
  deliveryTime: str(40),
  reserveUntil: str(10),
  comment: str(2000),
  withMounting: z.boolean(),
  bookingId: str(80).optional(),
  supplierPlaced: z.boolean(),
  cancellable: z.boolean(),
  cancelReason: str(500).optional(),
  needsConfirm: z.object({ reason: str(1000), oldTotal: money, newTotal: money }).optional(),
  prepay: z.object({ needed: z.boolean(), amount: money }).optional(),
  notices: z
    .array(z.object({ channel: z.enum(["sms", "tg", "max", "call"]), status: str(40), delivered: z.boolean(), at: iso }))
    .max(500)
    .optional()
    .catch(undefined),
  createdAt: iso,
  updatedAt: iso,
});

export const TsBookingSchema: z.ZodType<TsBooking> = z.object({
  id: str(80),
  tsId: z.number().int().optional(),
  version: z.number().int().min(0),
  pointId: z.number().int(),
  date: str(10),
  time: str(5),
  minutes: z.number().int().min(0).max(1440),
  services: z.array(str(60)).max(50),
  diameter: z.number().optional(),
  client: TsClientSchema,
  orderId: z.number().int().optional(),
  status: z.enum(["new", "confirmed", "moved", "done", "cancelled", "no_show"]),
  comment: str(2000).optional(),
  createdAt: iso,
  updatedAt: iso,
});

// ---------- Ответы API ----------

export const HealthSchema: z.ZodType<HealthResponse> = z.object({
  ok: z.boolean(),
  rev: z.number().int(),
  cycleAt: iso,
  stockAt: iso,
  outboxPending: z.number().int(),
});

/**
 * Позиции проверяем по одной: одна непонятная (дюймовый размер, слишком длинное название) не должна останавливать
 * цены и остатки остальных. Не прошла ни одна — значит, сменился сам формат: это ошибка всего ответа.
 */
const page = z.array(z.unknown()).max(1000);
function goodItems<R extends { items: unknown[] }>(r: R, ctx: z.RefinementCtx): Omit<R, "items"> & { items: TsTire[]; skipped: string[] } {
  const items: TsTire[] = [];
  const skipped: string[] = [];
  let first: { path: PropertyKey[]; message: string } | undefined;
  for (const x of r.items) {
    const p = TsTireSchema.safeParse(x);
    if (p.success) { items.push(p.data); continue; }
    first ??= p.error.issues[0];
    skipped.push(String((x as { id?: unknown } | null)?.id ?? "?").slice(0, 80));
  }
  if (first && !items.length) ctx.addIssue({ code: "custom", path: ["items", 0, ...first.path], message: first.message });
  return { ...r, items, skipped };
}
export const CatalogSchema: z.ZodType<CatalogResponse> = z.object({
  items: page,
  nextCursor: z.string().max(200).nullable(),
  rev: z.number().int().min(0),
}).transform(goodItems);
export const CatalogChangesSchema: z.ZodType<CatalogChangesResponse> = z.object({
  items: page,
  removed: z.array(goodsId).max(100_000),
  nextCursor: z.string().max(200).nullable(),
  rev: z.number().int().min(0),
}).transform(goodItems);
export const OffersSchema = z.array(TsOfferSchema).max(500);
export const PointsSchema = z.array(TsPointSchema).max(1000);
export const OrderChangesSchema: z.ZodType<OrderChangesResponse> = z.object({
  orders: z.array(TsOrderSchema).max(5000),
  rev: z.number().int().min(0),
});
export const QuoteSchema: z.ZodType<QuoteResponse> = z.object({
  lines: z
    .array(z.object({ goodsId, qty: z.number().int(), price: money, available: z.boolean(), maxQty: z.number().int().min(0) }))
    .max(200),
  total: money,
  readyDate: str(10).optional(),
});
export const CreateOrderSchema: z.ZodType<CreateOrderResponse> = z.object({ order: TsOrderSchema, replayed: z.boolean() });
export const UpdateOrderSchema: z.ZodType<UpdateOrderResponse> = z.object({ order: TsOrderSchema, pendingManager: z.boolean() });
export const CancelOrderSchema: z.ZodType<CancelOrderResponse> = z.object({ order: TsOrderSchema });
export const CallbackCreateSchema: z.ZodType<CallbackCreateResponse> = z.object({ ok: z.literal(true), id: z.number().int().positive() });
export const OrderNoticesSchema: z.ZodType<OrderNoticesResponse> = z.object({ ok: z.literal(true), count: z.number().int().nonnegative() });
export const OrderEnvelopeSchema = z.object({ order: TsOrderSchema });
export const BookingRespSchema: z.ZodType<BookingResponse> = z.object({ booking: TsBookingSchema, replayed: z.boolean().optional() });
export const PointRespSchema: z.ZodType<PointResponse> = z.object({ point: TsPointSchema });
export const UpsertClientSchema: z.ZodType<UpsertClientResponse> = z.object({
  client: TsClientSchema.extend({ id: z.number().int() }),
  created: z.boolean(),
});

const ERROR_CODES = [
  "unauthorized", "forbidden_ip", "rate_limited", "invalid", "not_found", "price_changed", "out_of_stock",
  "in_work", "version_conflict", "needs_manager", "idempotency_mismatch", "busy",
] as const;
export const TsErrorSchema: z.ZodType<TsError> = z.object({
  error: z.enum(ERROR_CODES).catch("invalid"),
  message: str(2000).catch(""),
  current: z.union([TsOrderSchema, TsBookingSchema]).optional(),
  offers: z.array(TsOfferSchema).max(500).optional(),
});

// ---------- Вебхуки TS → сайт ----------

const ev = <T extends string, D extends z.ZodTypeAny>(type: T, data: D) =>
  z.object({ id: z.string().uuid(), type: z.literal(type), occurredAt: iso, data });

export const TsEventSchema: z.ZodType<TsEvent> = z.discriminatedUnion("type", [
  ev("catalog.changed", z.object({ rev: z.number().int().min(0), changed: z.number().int().min(0), removed: z.number().int().min(0) })),
  ev("offer.unavailable", z.object({ ids: z.array(goodsId).max(1000), orderIds: z.array(z.number().int()).max(1000) })),
  ev("order.updated", TsOrderSchema),
  ev("order.cancelled", TsOrderSchema),
  ev("point.updated", TsPointSchema),
  ev("point.deleted", z.object({ id: z.number().int() })),
  ev("booking.updated", TsBookingSchema),
]);
