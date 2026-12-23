import { sitePhoto } from "../photo-url";
import { STOCK_MIN_SHOW } from "../stock";
import { canonicalBrandSlug } from "../brands-seed";
// Маппинг Tires Sync → типы сайта. Чистые функции без ввода-вывода (тесты — дорожка D).
import type { Season, StockLine, Tire } from "../types";
import type { CartLineInput, CreateOrderRequest } from "../tires-sync/contract";
import type { SiteOrderStatus, TsPoint, TsSeason, TsTire } from "../tires-sync/types";

const TR: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };

/** Адрес только латиницей: «Бизнес CW-2» → «biznes-cw-2» (кириллица в URL ломается при кодировании и хуже в выдаче) */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[а-яё]/g, (ch) => TR[ch] ?? "")
    .replace(/\*/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function mapSeason(s: TsSeason): Season | null {
  return s === "winter" ? "winter" : s === "summer" ? "summer" : s === "all" ? "allseason" : null;
}

export type SitePointRef = { id: string; name: string };
const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, "");

/** Точка TS → id точки сайта: site.slug из TS; пусто — точка сайта с тем же названием («Юнона» = «Юнона»); иначе "ts-<id>" */
function siteIdOf(p: TsPoint, site: SitePointRef[]): string {
  if (p.site.slug) return p.site.slug;
  const hit = site.find((s) => norm(s.name) === norm(p.name));
  return hit?.id ?? `ts-${p.id}`;
}

/** id точки TS → id точки сайта */
export function pointIdMap(points: TsPoint[], site: SitePointRef[] = []): Record<number, string> {
  const m: Record<number, string> = {};
  for (const p of points) m[p.id] = siteIdOf(p, site);
  return m;
}

/** id точки сайта → id точки TS */
export function sitePointToTs(points: TsPoint[], sitePointId: string, site: SitePointRef[] = []): number | undefined {
  return points.find((p) => siteIdOf(p, site) === sitePointId)?.id;
}

const addDays = (today: string, d: number) => new Date(Date.parse(today + "T00:00:00Z") + d * 864e5).toISOString().slice(0, 10);

/**
 * Позиция TS → Tire сайта. null — не показываем: снята, LT, неизвестный сезон, нулевая цена, нет остатка.
 * Нет данных в TS: euGrip/euNoise (евроэтикетка) — undefined; dotYear неизвестен — 0. UI должен скрывать их.
 * today — YYYY-MM-DD (для readyDate без даты); передаётся аргументом, чтобы функция была чистой.
 */
export function mapOffer(t: TsTire, points: Record<number, string>, today: string): Tire | null {
  const season = mapSeason(t.season);
  if (!season || t.carType === "LT" || !t.offer.available || t.offer.price <= 0) return null;
  const stock: StockLine[] = [];
  for (const s of t.offer.stock) {
    if (s.qty <= 0) continue;
    if (s.kind === "point") {
      const pid = s.pointId !== undefined ? points[s.pointId] : undefined;
      if (!pid) continue; // точка неизвестна сайту — не обещаем
      stock.push({ pointId: pid, qty: s.qty, readyDate: s.readyDate ?? today });
    } else {
      stock.push({ pointId: "supplier", qty: s.qty, readyDate: s.readyDate ?? addDays(today, 2) });
    }
  }
  // меньше STOCK_MIN_SHOW штук всего — не показываем (тот же порог — в настройках выгрузки на сайт в TS)
  if (stock.reduce((a, x) => a + x.qty, 0) < STOCK_MIN_SHOW) return null;
  const brand = t.brand.trim() || "Без бренда";
  const model = t.model.trim() || t.title.replace(new RegExp(`^${escapeRe(brand)}\\s*`, "i"), "").trim() || t.article;
  const diameter = t.diameter;
  return {
    id: t.id,
    slug: tireSlug(brand, model, t.width, t.profile, diameter, t.loadIndex, t.speedIndex, t.id),
    brand,
    brandSlug: canonicalBrandSlug(slugify(brand)),
    model,
    width: t.width,
    profile: t.profile,
    diameter,
    loadIndex: t.loadIndex,
    speedIndex: t.speedIndex,
    season,
    studded: t.studded,
    runflat: t.runflat,
    ...(t.carType === "C" ? { lightTruck: true } : {}),
    dotYear: t.dotYear ?? 0,
    price: t.offer.price,
    euGrip: undefined as unknown as Tire["euGrip"],
    euNoise: undefined as unknown as Tire["euNoise"],
    country: prettyCountry(t.country),
    ...(firstImage(t.images) ? { image: sitePhoto(t.id, firstImage(t.images)!) } : {}), // адрес на нашем сайте, источник — lib/photos.ts
    stock,
  };
}

/** «ГЕРМАНИЯ» → «Германия», «южная корея» → «Южная Корея» (в фиде страна бывает капсом) */
export const prettyCountry = (c: string) =>
  c.trim().toLowerCase().replace(/(^|[\s-])([a-zа-яё])/g, (_, p: string, ch: string) => p + ch.toUpperCase());

/** Первое фото по https — остальное не показываем (смешанный контент, javascript: и т.п.) */
export const firstImage = (imgs: string[] | undefined) => (imgs ?? []).find((u) => /^https:\/\/[^\s"'<>]+$/i.test(u));

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const tireSlug = (brand: string, model: string, w: number, p: number, d: number, li: string, si: string, id: string) =>
  `${slugify(brand)}-${slugify(model)}-${w}-${p}-r${d}-${slugify(li + si)}-${slugify(id)}`;

const qty = (t: Tire) => t.stock.reduce((a, x) => a + x.qty, 0);
const sameTireKey = (t: Tire) => [t.brandSlug, slugify(t.model), t.width, t.profile, t.diameter, t.loadIndex, t.speedIndex, t.studded].join("|");

/**
 * Весь каталог TS → список Tire (сортировка стабильная по id).
 * Одна и та же шина у поставщика бывает под двумя id — показываем одну карточку: дешевле, при равной цене — с бо́льшим остатком
 * (иначе две страницы с одинаковым title и description — дубли для поисковиков).
 */
export function mapCatalog(items: TsTire[], points: TsPoint[], today: string, site: SitePointRef[] = []): Tire[] {
  const pm = pointIdMap(points, site);
  const best = new Map<string, Tire>();
  for (const t of [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const m = mapOffer(t, pm, today);
    if (!m) continue;
    const k = sameTireKey(m);
    const cur = best.get(k);
    if (!cur || m.price < cur.price || (m.price === cur.price && qty(m) > qty(cur))) best.set(k, m);
  }
  return [...best.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Статус TS для админки сайта */
export const STATUS_NAME: Record<SiteOrderStatus, string> = {
  accepted: "Принят (новый, не обработан)",
  placed: "Заказ оформлен",
  in_transit: "В пути",
  ready: "На точке (ждём клиента)",
  shipped: "Отправлен в ТК",
  done: "Выполнен",
  cancelled: "Отменён",
  in_work: "В работе",
};

/** Минимум полей заказа сайта, нужных для передачи в TS (совместим с lib/types Order) */
export interface SiteOrderLike {
  id: string;
  lines: { tireId: string; qty: number; price: number }[];
  pointId: string;
  withMounting: boolean;
  mountingService?: "replace" | "assemble";
  bigCar?: boolean;
  delivery?: { zoneName: string; price: number; address: string };
  name: string;
  phone: string;
  comment?: string;
}

/**
 * Заказ сайта → запрос POST /orders. expectedTotal — только товары (монтаж — услуга сайта, в TS не продаётся).
 * test=true — заказ не уходит поставщику (до решения владельца об автоотправке).
 */
export function orderToTsRequest(o: SiteOrderLike, points: TsPoint[], test: boolean, site: SitePointRef[] = []): CreateOrderRequest {
  const lines: CartLineInput[] = o.lines.map((l) => ({ goodsId: l.tireId, qty: l.qty }));
  const pointId = sitePointToTs(points, o.pointId, site);
  const note = pointId === undefined ? `Точка сайта: ${o.pointId} (нет в TS)` : "";
  return {
    siteOrderId: o.id,
    lines,
    expectedTotal: o.lines.reduce((a, l) => a + l.qty * l.price, 0),
    client: { name: o.name, phone: o.phone },
    way: "point",
    pointId,
    comment: [o.comment ?? "", note, o.withMounting ? (o.mountingService === "assemble" ? "Нужна сборка колёс" : "Нужен шиномонтаж") + (o.bigCar ? " (большая машина)" : "") : "", o.delivery ? `Доставка: ${o.delivery.zoneName}, ${o.delivery.price} ₽, ${o.delivery.address}` : ""].filter(Boolean).join(" · ").slice(0, 1000),
    withMounting: o.withMounting,
    test,
  };
}
