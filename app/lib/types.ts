// Модель данных сайта. Поля повторяют фид Tires Sync (см. docs/integration-tires-sync.md);
// при подключении API типы сверить с lib/tires-sync/types.ts.

export type Season = "winter" | "summer" | "allseason";

export interface Tire {
  id: string;
  slug: string;
  brand: string;
  brandSlug: string;
  model: string;
  width: number;
  profile: number;
  diameter: number;
  loadIndex: string;
  speedIndex: string;
  season: Season;
  studded: boolean;
  runflat: boolean;
  /** лёгкогрузовая шина (маркировка C в размере: 185/75 R16C) — из фида TS carType "C" */
  lightTruck?: boolean;
  dotYear: number; // год производства из фида, если есть; на сайте НЕ показываем (данных по каждой шине нет, владелец 05.12)
  price: number; // ₽ за 1 шт
  euGrip?: "A" | "B" | "C" | "D" | "E";
  euNoise?: number; // дБ
  country: string;
  /** фото из фида Tires Sync (первое https); нет — рисуем заглушку */
  image?: string;
  stock: StockLine[];
}

export interface StockLine {
  pointId: string | "supplier";
  qty: number;
  /** когда будет на точке, ISO-дата; для склада поставщика — дата привоза */
  readyDate: string;
}

export interface Point {
  id: string;
  slug: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  hours: string;
  posts: number; // постов монтажа — сколько записей в один слот
  active: boolean;
  note?: string;
}

export interface Booking {
  id: string;
  pointId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  name: string;
  phone: string;
  car?: string;
  diameter?: number;
  createdAt: string;
  status: "new" | "confirmed" | "done" | "cancelled";
}

export interface OrderLine {
  tireId: string;
  qty: number;
  price: number;
  /** марка, модель, размер на момент заказа: шина может уйти из каталога, а в заказе должна остаться */
  name?: string;
}

export interface Order {
  id: string;
  lines: OrderLine[];
  pointId: string;
  withMounting: boolean;
  /** какая услуга монтажа выбрана в корзине; нет — старый заказ = замена шин */
  mountingService?: "replace" | "assemble";
  /** покупатель отметил «большая машина» — монтаж по второй таблице прайса */
  bigCar?: boolean;
  mountingPrice: number;
  /** доставка вместо самовывоза: зона, цена (с сервера), адрес */
  delivery?: { zoneId: string; zoneName: string; price: number; address: string };
  total: number;
  name: string;
  phone: string;
  comment?: string;
  createdAt: string;
  /** статус как в Tires Sync; синхронизация — docs/integration-tires-sync.md */
  status: "new" | "sent_to_ts" | "confirmed" | "at_point" | "issued" | "cancelled";
  /** секрет ссылки на страницу заказа /zakaz/<id>/<token>/ (без регистрации) */
  token?: string;
  /** ключ отправки из корзины: повтор той же отправки не создаёт второй заказ */
  reqId?: string;
  /** история статусов для покупателя: что и когда (lib/order-status.ts) */
  history?: { s: import("./order-status").CustomerStatus; at: string }[];
  /** подписки на уведомления: id чата Telegram / пользователя Макс (удаляются после выдачи или отмены) */
  subs?: { tg?: number; max?: number };
  /** журнал уведомлений покупателю: канал, статус, доставлено ли, когда */
  notices?: { ch: "sms" | "tg" | "max" | "call"; s: string; ok: boolean; at: string }[];
}
