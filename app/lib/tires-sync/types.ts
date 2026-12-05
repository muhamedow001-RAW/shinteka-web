// Типы обмена с Tires Sync (API v1). Описание и ссылки на код TS — docs/integration-tires-sync.md.
// Только типы: без сетевых вызовов. Деньги — целые ₽, время — ISO 8601 со смещением ("2026-11-30T12:00:00+03:00").

export type IsoDateTime = string;
/** YYYY-MM-DD */
export type IsoDate = string;
/** HH:MM */
export type HhMm = string;

/** id товара у поставщика; у доп. поставщиков с префиксом "s<N>-" */
export type TsGoodsId = string;

/** Сезон TS (models.Season): "all" на сайте показываем как «всесезонные» */
export type TsSeason = "winter" | "summer" | "all" | "unknown";

/** "" — легковая, "C" — лёгкогрузовая (продаётся), "LT" — не продаётся */
export type TsCarType = "" | "C" | "LT";

// ---------- Каталог ----------

/** Карточка шины: поля Offer + модель Авито. Закупочная цена (base_price) сюда не входит никогда. */
export interface TsTire {
  id: TsGoodsId;
  /** артикул поставщика */
  article: string;
  /** бренд как в справочнике Авито */
  brand: string;
  /** модель как в справочнике Авито; пусто — не сопоставлена */
  model: string;
  /** имя из выгрузки поставщика — для поиска, не для показа */
  supplierName: string;
  /** заголовок, как в фиде (feed.compose_title) */
  title: string;
  width: number;
  /** профиль, % */
  profile: number;
  diameter: number;
  /** индекс нагрузки, напр. "94" или "107/105" */
  loadIndex: string;
  /** индекс скорости */
  speedIndex: string;
  season: TsSeason;
  studded: boolean;
  runflat: boolean;
  xl: boolean;
  carType: TsCarType;
  /** производитель авто: "BMW", "Mercedes-Benz"… (feed.homologation_brand), пусто — нет */
  homologation: string;
  country: string;
  /** год выпуска; недели DOT в TS нет; null — неизвестен */
  dotYear: number | null;
  images: string[];
  /** описание по шаблону аккаунта (description.render_description), без телефона Авито */
  description?: string;
  offer: TsOffer;
  /** номер ревизии каталога, в которой позиция последний раз менялась */
  rev: number;
  updatedAt: IsoDateTime;
}

/** Цена и остаток в канале «сайт» */
export interface TsOffer {
  id: TsGoodsId;
  /** цена за 1 шт., ₽ (pricing.position_price по аккаунту сайта) */
  price: number;
  /** цена комплекта 4 шт., если есть правило pack4 */
  price4?: number;
  /** сумма по всем строкам stock */
  totalQty: number;
  stock: TsStockLine[];
  /** false — снята (нет у поставщика, ниже порога, исключена владельцем) */
  available: boolean;
  /** причина недоступности (filters.exclusion_reason и т.п.) */
  reason?: "absent_from_supplier" | "low_stock" | "brand_excluded" | "size_excluded" | "old_production" | "not_enabled" | "other";
}

export interface TsStockLine {
  /** "supplier" — склад поставщика; "point" — наши шины на точке (ОТХ, oth_stock) */
  kind: "supplier" | "point";
  /** для kind="point" — id точки TS */
  pointId?: number;
  /** склад/территория поставщика */
  warehouse?: string;
  qty: number;
  /** ориентир, когда будет на точке; для kind="point" — сегодня */
  readyDate?: IsoDate;
}

// ---------- Точки ----------

/** Точка выдачи/шиномонтажа. Логистические поля — главный TS, витрина (site) — главный сайт. */
export interface TsPoint {
  id: number;
  name: string;
  address: string;
  hours: string;
  mapUrl: string;
  managerName: string;
  managerPhone: string;
  /** есть адрес доставки поставщика: на точку можно везти заказ */
  pickup: boolean;
  /** «Где (для описания)»: «на Юноне» */
  whereText: string;
  site: TsPointSite;
  updatedAt: IsoDateTime;
}

/** Поля витрины, которые ведёт админка сайта (в TS хранятся как есть) */
export interface TsPointSite {
  slug: string;
  visible: boolean;
  lat: number | null;
  lng: number | null;
  phone: string;
  /** постов монтажа: сколько записей в один слот */
  posts: number;
  /** длина слота, мин */
  slotMinutes: number;
  services: TsService[];
  note?: string;
}

export interface TsService {
  code: string;
  name: string;
  /** цена за комплект 4 колёс, ₽; null — по запросу */
  price: number | null;
  /** для каких радиусов, пусто — для всех */
  diameters?: number[];
  minutes: number;
}

// ---------- Клиент ----------

export interface TsClient {
  /** client.id в TS; нет — ещё не создан */
  id?: number;
  name: string;
  /** +7XXXXXXXXXX (connections.normalize_phone) */
  phone: string;
  email?: string;
  car?: string;
}

// ---------- Заказ ----------

/** Коды этапов TS (orders.DEFAULT_STAGES). Имена этапов меняет владелец — опираться только на код. */
export type TsStageCode =
  | "from_point" | "new" | "talk" | "wait"
  | "placed" | "moving" | "at_point" | "shipped" | "done"
  | "cancel" | "oth" | "return_agree" | "return_given" | "return"
  | "custom";

/** Статус для клиента (shop_cart.STATUS) */
export type SiteOrderStatus =
  | "accepted" // Принят
  | "placed" // Заказ оформлен (у поставщика)
  | "in_transit" // В пути
  | "ready" // Готов к выдаче
  | "shipped" // Отправлен в ТК
  | "done" // Выполнен
  | "cancelled" // Отменён
  | "in_work"; // этап владельца без кода

export const STAGE_TO_STATUS: Record<TsStageCode, SiteOrderStatus> = {
  from_point: "accepted",
  new: "accepted",
  talk: "accepted",
  wait: "accepted",
  placed: "placed",
  moving: "in_transit",
  at_point: "ready",
  shipped: "shipped",
  done: "done",
  cancel: "cancelled",
  oth: "cancelled",
  return_agree: "cancelled",
  return_given: "cancelled",
  return: "cancelled",
  custom: "in_work",
};

export type TsCancelReason = "отменил клиент" | "не выкупил" | "отказ клиента" | "точка не передала статус" | "другое";

export interface TsOrderLine {
  /** order_item.id; нет — строка ещё не в TS */
  lineId?: number;
  goodsId: TsGoodsId;
  article: string;
  name: string;
  qty: number;
  /** цена продажи за 1 шт. (order_item.sale_unit), ₽ */
  price: number;
  /** "point" — шины уже на точке (с ОТХ), поставщику не заказываются */
  from: "supplier" | "point";
}

export interface TsOrder {
  /** order_card.id */
  id: number;
  /** id заказа на сайте */
  siteOrderId: string;
  /** +1 при каждом изменении; для If-Match и порядка вебхуков */
  version: number;
  stage: { code: TsStageCode; name: string };
  status: SiteOrderStatus;
  lines: TsOrderLine[];
  total: number;
  client: TsClient;
  way: "point" | "delivery";
  pointId: number | null;
  deliveryAddress?: string;
  deliveryDate: IsoDate | "";
  deliveryTime: string;
  /** до какой даты точка держит заказ (order_card.reserve_until) */
  reserveUntil: IsoDate | "";
  comment: string;
  withMounting: boolean;
  bookingId?: string;
  /** номер у поставщика есть — отмена только через менеджера */
  supplierPlaced: boolean;
  cancellable: boolean;
  cancelReason?: string;
  /** менеджер изменил состав/цену: клиент должен согласиться (confirm-change) */
  needsConfirm?: { reason: string; oldTotal: number; newTotal: number };
  prepay?: { needed: boolean; amount: number };
  /** журнал уведомлений покупателю (с сайта и отметки менеджеров в панели TS) — показываем в админке сайта */
  notices?: { channel: "sms" | "tg" | "max" | "call"; status: string; delivered: boolean; at: string }[];
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

// ---------- Запись на шиномонтаж (главный — сайт) ----------

export type BookingStatus = "new" | "confirmed" | "moved" | "done" | "cancelled" | "no_show";

export interface TsBooking {
  /** id записи на сайте */
  id: string;
  /** id в TS после передачи */
  tsId?: number;
  version: number;
  pointId: number;
  date: IsoDate;
  time: HhMm;
  minutes: number;
  services: string[];
  diameter?: number;
  client: TsClient;
  /** связанный заказ шин */
  orderId?: number;
  status: BookingStatus;
  comment?: string;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

// ---------- События (вебхуки) ----------

export type TsEventType =
  | "catalog.changed"
  | "offer.unavailable"
  | "order.updated"
  | "order.cancelled"
  | "point.updated"
  | "point.deleted"
  | "booking.updated";

export type SiteEventType = "booking.cancelled" | "order.client_message";

interface EventBase<T extends string, D> {
  /** UUID, то же значение в заголовке X-TS-Event-Id */
  id: string;
  type: T;
  occurredAt: IsoDateTime;
  data: D;
}

export type TsEvent =
  | EventBase<"catalog.changed", { rev: number; changed: number; removed: number }>
  | EventBase<"offer.unavailable", { ids: TsGoodsId[]; orderIds: number[] }>
  | EventBase<"order.updated", TsOrder>
  | EventBase<"order.cancelled", TsOrder>
  | EventBase<"point.updated", TsPoint>
  | EventBase<"point.deleted", { id: number }>
  | EventBase<"booking.updated", TsBooking>;

export type SiteEvent =
  | EventBase<"booking.cancelled", { id: string; tsId?: number; version: number; reason: string }>
  | EventBase<"order.client_message", { orderId: number; text: string }>;
