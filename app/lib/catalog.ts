import { STOCK_MIN_SHOW } from "./stock";
import { canonicalBrandSlug } from "./brands-seed";
import { SITE_BRANDS } from "./brand-list";
import type { Season, Tire } from "./types";
import { tsCatalog } from "./catalog-source";

// Демо-каталог: детерминированный, ~70 позиций. Заменится на API Tires Sync.
const MODELS: { brand: string; model: string; season: Season; studded: boolean; country: string; base: number }[] = [
  { brand: "Ikon", model: "Character Ice 7", season: "winter", studded: true, country: "Россия", base: 5200 },
  { brand: "Ikon", model: "Autograph Snow 3", season: "winter", studded: false, country: "Россия", base: 5600 },
  { brand: "Cordiant", model: "Snow Cross 2", season: "winter", studded: true, country: "Россия", base: 4100 },
  { brand: "Viatti", model: "Brina Nordico", season: "winter", studded: true, country: "Россия", base: 3900 },
  { brand: "Kumho", model: "WinterCraft Ice WI32", season: "winter", studded: true, country: "Корея", base: 5400 },
  { brand: "Yokohama", model: "iceGuard IG65", season: "winter", studded: true, country: "Россия", base: 6900 },
  { brand: "Hankook", model: "Winter i*cept IZ3", season: "winter", studded: false, country: "Корея", base: 6200 },
  { brand: "Cordiant", model: "Comfort 2", season: "summer", studded: false, country: "Россия", base: 3600 },
  { brand: "Ikon", model: "Nordman SX3", season: "summer", studded: false, country: "Россия", base: 3900 },
  { brand: "Kumho", model: "Ecsta HS52", season: "summer", studded: false, country: "Корея", base: 5100 },
  { brand: "Yokohama", model: "BluEarth-Es ES32", season: "summer", studded: false, country: "Россия", base: 5300 },
  { brand: "Hankook", model: "Kinergy 4S2", season: "allseason", studded: false, country: "Корея", base: 5800 },
];

const SIZES: [number, number, number, string, string][] = [
  [175, 65, 14, "82", "T"],
  [185, 65, 15, "92", "T"],
  [195, 65, 15, "95", "T"],
  [205, 55, 16, "94", "T"],
  [205, 60, 16, "96", "T"],
  [215, 60, 16, "99", "H"],
  [215, 65, 16, "102", "T"],
  [225, 45, 17, "94", "V"],
  [225, 55, 17, "101", "V"],
  [235, 55, 18, "104", "V"],
];

const POINT_IDS = ["yunona", "rustaveli", "yanino"];

function rnd(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/\*/g, "")
    .replace(/[^a-z0-9а-яё]+/gi, "-")
    .replace(/^-|-$/g, "");

function buildCatalog(): Tire[] {
  const out: Tire[] = [];
  let n = 0;
  MODELS.forEach((m, mi) => {
    SIZES.forEach((s) => {
      n++;
      if (rnd(n) < 0.42) return; // не каждая модель в каждом размере
      const [width, profile, diameter, li, si2] = s;
      const price = Math.round((m.base + (diameter - 14) * 900 + (width - 175) * 12 + rnd(n + 7) * 600) / 10) * 10;
      const today = new Date();
      const day = (d: number) => new Date(today.getTime() + d * 864e5).toISOString().slice(0, 10);
      const stock = POINT_IDS.map((p, pi) => ({
        pointId: p,
        qty: rnd(n * 3 + pi) < 0.45 ? 0 : Math.floor(rnd(n * 5 + pi) * 12),
        readyDate: day(0),
      })).filter((x) => x.qty > 0);
      stock.push({ pointId: "supplier", qty: Math.floor(rnd(n + 11) * 40) + 4, readyDate: day(2 + Math.floor(rnd(n + 3) * 3)) });
      const id = `D${1000 + n}`;
      const size = `${width}-${profile}-r${diameter}`;
      out.push({
        id,
        slug: `${slugify(m.brand)}-${slugify(m.model)}-${size}-${li}${si2.toLowerCase()}-${id.toLowerCase()}`,
        brand: m.brand,
        brandSlug: canonicalBrandSlug(slugify(m.brand)),
        model: m.model,
        width,
        profile,
        diameter,
        loadIndex: li,
        speedIndex: si2,
        season: m.season,
        studded: m.studded,
        runflat: false,
        dotYear: rnd(n + 1) < 0.8 ? 2026 : 2025,
        price,
        euGrip: (["A", "B", "C"] as const)[Math.floor(rnd(n + 2) * 3)],
        euNoise: 67 + Math.floor(rnd(n + 4) * 6),
        country: m.country,
        stock,
      });
      void mi;
    });
  });
  return out;
}

/** Меньше STOCK_MIN_SHOW штук всего — на сайте не показываем (владелец 05.12) */
const DEMO: Tire[] = buildCatalog().filter((t) => t.stock.reduce((a, x) => a + x.qty, 0) >= STOCK_MIN_SHOW);

/**
 * Каталог для страниц. CATALOG_SOURCE=ts — локальная копия Tires Sync (data/ts-catalog.json, её обновляет /api/ts/sync),
 * иначе демо. Функция, а не константа: копия меняется без перезапуска сайта (см. ./catalog-source).
 */
export const catalog = (): Tire[] => tsCatalog() ?? DEMO;

export const SEASON_SLUG: Record<string, Season> = { zimnie: "winter", letnie: "summer", vsesezonnye: "allseason" };
export const SEASON_NAME: Record<Season, { one: string; many: string; slug: string }> = {
  winter: { one: "Зима", many: "Зимние", slug: "zimnie" },
  summer: { one: "Лето", many: "Летние", slug: "letnie" },
  allseason: { one: "Всесезон", many: "Всесезонные", slug: "vsesezonnye" },
};

export interface Filter {
  season?: Season;
  width?: number;
  profile?: number;
  diameter?: number;
  brand?: string;
  studded?: boolean;
}

export const sizeLabel = (t: { width: number; profile: number; diameter: number }) => `${t.width}/${t.profile} R${t.diameter}`;
/** Размер с буквой C у лёгкогрузовых — как на боковине (185/75 R16C) */
export const sizeFull = (t: { width: number; profile: number; diameter: number; lightTruck?: boolean }) => sizeLabel(t) + (t.lightTruck ? "C" : "");
export const sizeSlug = (w: number, p: number, d: number) => `${w}-${p}-r${d}`;

export function parseSegments(segs: string[]): Filter | null {
  const f: Filter = {};
  for (const s of segs) {
    const size = s.match(/^(\d{3})-(\d{2})-r(\d{2})$/);
    const diam = s.match(/^r(\d{2})$/);
    if (SEASON_SLUG[s] && !f.season) f.season = SEASON_SLUG[s];
    else if (s === "shipovannye") f.studded = true;
    else if (s === "neshipovannye") f.studded = false;
    else if (size) Object.assign(f, { width: +size[1], profile: +size[2], diameter: +size[3] });
    else if (diam) f.diameter = +diam[1];
    else if (allBrands().some((b) => b.slug === s)) f.brand = s;
    else return null;
  }
  // бренд без наличия — только его главная страница, без сезонов и размеров
  if (f.brand && !brandsInStock().some((b) => b.slug === f.brand) && (f.season || f.width || f.diameter || f.studded !== undefined)) return null;
  return f;
}

export function filterPath(f: Filter): string {
  const parts: string[] = [];
  if (f.season) parts.push(SEASON_NAME[f.season].slug);
  if (f.brand) parts.push(f.brand);
  if (f.studded === true) parts.push("shipovannye");
  if (f.studded === false) parts.push("neshipovannye");
  if (f.width && f.profile && f.diameter) parts.push(sizeSlug(f.width, f.profile, f.diameter));
  else if (f.diameter) parts.push(`r${f.diameter}`);
  return `/shiny/${parts.length ? parts.join("/") + "/" : ""}`;
}

/** Самая узкая готовая выборка под фильтр: без неё карта сайта на 10 тыс. шин считалась бы 20 секунд и останавливала сайт */
function pool(f: Filter): Tire[] {
  const d = derived();
  if (f.width && f.profile && f.diameter) return d.bySize.get(`${f.width}/${f.profile}/${f.diameter}`) ?? [];
  if (f.brand) return d.byBrand.get(f.brand) ?? [];
  if (f.diameter) return d.byDiameter.get(f.diameter) ?? [];
  return catalog();
}

export function applyFilter(f: Filter, list: Tire[] = pool(f)): Tire[] {
  return list.filter(
    (t) =>
      (!f.season || t.season === f.season) &&
      (!f.width || t.width === f.width) &&
      (!f.profile || t.profile === f.profile) &&
      (!f.diameter || t.diameter === f.diameter) &&
      (!f.brand || t.brandSlug === f.brand) &&
      (f.studded === undefined || t.studded === f.studded),
  );
}

/**
 * Каноническая страница фильтра. Пока в каталоге один сезон, «Шины 205/55 R16» и «Зимние шины 205/55 R16» показывают одно и то же:
 * для поиска оставляем сезонную (по «шины <размер> купить» в топе Яндекса — страницы «сезон + размер», 23.12), остальные ссылаются
 * на неё через canonical и не попадают в карту сайта. Появятся шины другого сезона — страница сама станет самостоятельной.
 * «Шипованные + размер» = «зимние + размер» → на неё же; «сезон + бренд» и «бренд + шипы» = весь бренд → на страницу бренда.
 */
export function canonicalFilter(f: Filter): Filter {
  const items = applyFilter(f);
  if (!items.length) return f;
  const same = (x: Filter) => applyFilter(x).length === items.length;
  // «Шипованные» = «зимние шипованные»: шипов у других сезонов не бывает. Нешипованные — пока в наличии только зимние
  if (f.studded !== undefined && !f.season && same({ ...f, season: "winter" })) f = { ...f, season: "winter" };
  if (f.brand) {
    if (f.studded !== undefined && same({ ...f, studded: undefined })) f = { ...f, studded: undefined };
    return f.season && f.studded === undefined && same({ ...f, season: undefined }) ? { ...f, season: undefined } : f;
  }
  if (!f.width && !f.diameter) return f;
  if (f.season && f.studded !== undefined && same({ ...f, studded: undefined })) return { ...f, studded: undefined };
  if (!f.season && f.studded === undefined) {
    const season = items[0].season;
    if (season !== "allseason" && items.every((t) => t.season === season)) return { ...f, season };
  }
  return f;
}
/** Путь канонической страницы фильтра — для canonical, карты сайта и меню */
export const canonicalPath = (f: Filter): string => filterPath(canonicalFilter(f));

/** Размеры по спросу в СПб (Вордстат, 23.12.2026): «Часто ищут», меню, поиск. Показываем только те, что в наличии */
const DEMAND_SIZES = ["205-55-r16", "185-65-r15", "215-65-r16", "195-65-r15", "225-65-r17", "205-60-r16", "225-60-r18", "225-45-r17"];
export function popularSizes(season?: Season): Derived["sizes"] {
  const n = new Map<string, number>();
  for (const t of catalog()) if (!season || t.season === season) { const k = sizeSlug(t.width, t.profile, t.diameter); n.set(k, (n.get(k) ?? 0) + 1); }
  const rank = (slug: string) => { const i = DEMAND_SIZES.indexOf(slug); return i < 0 ? DEMAND_SIZES.length : i; };
  // дальше списка спроса — у чего больше выбор
  return sizesList().filter((s) => n.has(s.slug)).sort((a, b) => rank(a.slug) - rank(b.slug) || n.get(b.slug)! - n.get(a.slug)!);
}

/** «Зимняя шипованная резина 205/55 R16» — так ищут не реже, чем «шины» («купить резину в спб» — 4,6 тыс./мес) */
export function rubberTitle(f: Filter): string {
  const adj = [f.season ? { winter: "зимняя", summer: "летняя", allseason: "всесезонная" }[f.season] : "", f.studded === true ? "шипованная" : ""].filter(Boolean);
  const phrase = [...adj, "резина"].join(" ");
  const brand = f.brand ? " " + (allBrands().find((b) => b.slug === f.brand)?.name ?? "") : "";
  const size = f.width ? " " + sizeLabel(f as Required<Filter>) : f.diameter ? ` R${f.diameter}` : "";
  return `${phrase[0].toUpperCase()}${phrase.slice(1)}${brand}${size}${f.studded === false ? " без шипов (липучка)" : ""}`;
}

export function filterTitle(f: Filter): string {
  // порядок слов — как в запросах: «зимние шипованные шины», а не «зимние шины шипованные»
  const phrase = [f.season ? SEASON_NAME[f.season].many : "", f.studded === true ? "шипованные" : f.studded === false ? "нешипованные" : "", "шины"].filter(Boolean).join(" ");
  const kind = phrase[0].toUpperCase() + phrase.slice(1);
  const brand = f.brand ? " " + (allBrands().find((b) => b.slug === f.brand)?.name ?? "") : "";
  const size = f.width ? " " + sizeLabel(f as Required<Filter>) : f.diameter ? ` R${f.diameter}` : "";
  return `${kind}${brand}${size}`;
}

/** Заголовок листинга: размер, где в наличии только лёгкогрузовые, пишем как на боковине — «R16C» */
export function listingTitle(f: Filter, items: Pick<Tire, "lightTruck">[]): string {
  const t = filterTitle(f);
  return f.width && items.length > 0 && items.every(isLightTruck) ? t + "C" : t;
}

// Производные списки пересчитываются, только когда сменился сам каталог
type Derived = { brands: { slug: string; name: string }[]; all: { slug: string; name: string }[]; sizes: { slug: string; width: number; profile: number; diameter: number }[]; bySlug: Map<string, Tire>; byId: Map<string, Tire>; bySize: Map<string, Tire[]>; byBrand: Map<string, Tire[]>; byDiameter: Map<number, Tire[]> };
function groupBy<K>(list: Tire[], key: (t: Tire) => K): Map<K, Tire[]> {
  const m = new Map<K, Tire[]>();
  for (const t of list) {
    const k = key(t), g = m.get(k);
    if (g) g.push(t);
    else m.set(k, [t]);
  }
  return m;
}
let memo: { list: Tire[]; d: Derived } | null = null;
function derived(): Derived {
  const list = catalog();
  if (memo?.list === list) return memo.d;
  const brands = Array.from(new Map(list.map((t) => [t.brandSlug, { slug: t.brandSlug, name: t.brand }])).values());
  const d: Derived = {
    brands,
    all: [...brands, ...SITE_BRANDS.filter((x) => !brands.some((b) => b.slug === x.slug))],
    sizes: Array.from(new Set(list.map((t) => sizeSlug(t.width, t.profile, t.diameter)))).map((s) => {
      const m = s.match(/^(\d+)-(\d+)-r(\d+)$/)!;
      return { slug: s, width: +m[1], profile: +m[2], diameter: +m[3] };
    }),
    bySlug: new Map(list.map((t) => [t.slug, t])),
    byId: new Map(list.map((t) => [t.id, t])),
    bySize: groupBy(list, (t) => `${t.width}/${t.profile}/${t.diameter}`),
    byBrand: groupBy(list, (t) => t.brandSlug),
    byDiameter: groupBy(list, (t) => t.diameter),
  };
  memo = { list, d };
  return d;
}

/** Бренды, которые есть в каталоге */
export const brandsInStock = () => derived().brands;
/** Все бренды со страницей: из каталога + постоянный список сайта (lib/brand-list.ts) */
export const allBrands = () => derived().all;
export const sizesList = () => derived().sizes;
export const getTire = (slug: string) => derived().bySlug.get(slug);
export const getTireById = (id: string) => derived().byId.get(id);
export const totalQty = (t: Tire) => t.stock.reduce((a, s) => a + s.qty, 0);
export const pointQty = (t: Tire) => t.stock.filter((s) => s.pointId !== "supplier").reduce((a, s) => a + s.qty, 0);

/** Шина для кроссоверов и внедорожников — производитель сам пометил модель «SUV» или «4x4» (Ikon Autograph Ice 9 SUV). Без догадок по размеру. */
/** RunFlat — только по признаку из фида (посадочная /shiny/runflat/) */
export const isRunflat = (t: Pick<Tire, "runflat">) => t.runflat;
export const isSuv = (t: Pick<Tire, "model">) => /(^|[^a-z0-9])(suv|4x4)([^a-z0-9]|$)/i.test(t.model);

/** Лёгкогрузовая шина (C) — для микроавтобусов, фургонов, малотоннажных грузовиков; по маркировке из фида TS */
export const isLightTruck = (t: Pick<Tire, "lightTruck">) => t.lightTruck === true;

/** Посадочная индексируется, только если в ней ≥3 товаров (research.md) */
export const MIN_LANDING = 3;

export const rub = (n: number) => n.toLocaleString("ru-RU").replace(/,/g, " ") + " ₽";
