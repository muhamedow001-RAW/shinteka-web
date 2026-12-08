/**
 * Версия витрины и ряд разделов под шапкой (владелец 08.12).
 * Версия 1 — как было; версия 2 — «продаём шины, а не точки» (макет docs/mockups/redesign-v2): без жёлтой кнопки
 * «Адреса шиномонтажа», плитки — товарные разделы, на главной «Как купить» и «Получение и оплата» одним блоком.
 * Порядок плиток: «авто» — по расписанию сезонов (ниже), «вручную» — как расставили в админке «Главная».
 */

export type TileId = "winter" | "studded" | "nonstudded" | "summer" | "sizes" | "brands" | "sale" | "calc";

export interface Tile {
  id: TileId;
  label: string;
  /** короткая подпись для чипов на телефоне */
  short: string;
  href: string;
  /** контур иконки (Tabler, 24×24) */
  d: string;
}

export const TILES: Record<TileId, Omit<Tile, "id">> = {
  winter: { label: "Зимние шины", short: "Зимние", href: "/shiny/zimnie/", d: "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 4l3 2 3-2M9 20l3-2 3 2" },
  studded: { label: "Шипованные", short: "Шипы", href: "/shiny/zimnie/shipovannye/", d: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v2M12 15v2M7 12h2M15 12h2M8.5 8.5l1.4 1.4M14.1 14.1l1.4 1.4M15.5 8.5l-1.4 1.4M9.9 14.1l-1.4 1.4" },
  nonstudded: { label: "Липучка", short: "Липучка", href: "/shiny/zimnie/neshipovannye/", d: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 9c1 1 3 1 4 0s3-1 4 0M8 13c1 1 3 1 4 0s3-1 4 0" },
  summer: { label: "Летние шины", short: "Летние", href: "/shiny/letnie/", d: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" },
  sizes: { label: "Шины по размеру", short: "По размеру", href: "/shiny/", d: "M4 7h16M4 12h10M4 17h6M17 14l3 3-3 3" },
  brands: { label: "Бренды", short: "Бренды", href: "/brendy/", d: "M4 7l8-4 8 4v10l-8 4-8-4zM12 11v10M4 7l8 4 8-4" },
  sale: { label: "Распродажа", short: "Распродажа", href: "", d: "M7.5 7.5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0M3 6v5.17a2 2 0 0 0 .59 1.41l7.83 7.83a2 2 0 0 0 2.83 0l5.17-5.17a2 2 0 0 0 0-2.83L11.58 4.59A2 2 0 0 0 10.17 4H5a2 2 0 0 0-2 2" },
  calc: { label: "Шинный калькулятор", short: "Калькулятор", href: "/sovety/kalkulyator-shin/", d: "M6 3h12v18H6zM9 7h6M9 11h1M12 11h1M9 14h1M12 14h1M9 17h1M12 17h1M15 14v3" },
};
export const TILE_IDS = Object.keys(TILES) as TileId[];

/**
 * Расписание акцентов: в Петербурге зимние начинают покупать в сентябре, летние — с марта
 * (то же деление, что у сезона главной: сентябрь–февраль зима, март–август лето).
 * Внутри сезона: в начале — сам сезон и его подвиды, в конце сезона — распродажа и следующий сезон ближе.
 */
export const SCHEDULE: { name: string; months: number[]; order: TileId[] }[] = [
  { name: "Перед зимой (сентябрь–ноябрь)", months: [9, 10, 11], order: ["winter", "studded", "nonstudded", "sizes", "brands", "sale", "summer", "calc"] },
  { name: "Зима (декабрь–февраль)", months: [12, 1, 2], order: ["winter", "studded", "nonstudded", "sale", "sizes", "brands", "summer", "calc"] },
  { name: "Весна (март–май)", months: [3, 4, 5], order: ["summer", "sizes", "brands", "sale", "winter", "calc", "studded", "nonstudded"] },
  { name: "Лето (июнь–август)", months: [6, 7, 8], order: ["summer", "sizes", "brands", "calc", "sale", "winter", "studded", "nonstudded"] },
];

export type SiteVersion = 1 | 2;
export interface SectionsCfg {
  version: SiteVersion;
  mode: "auto" | "manual";
  /** порядок для режима «вручную» */
  order: TileId[];
  hidden: TileId[];
  /** «Распродажа» показывается, только если включена и задана ссылка (своих скидок в фиде пока нет) */
  saleOn: boolean;
  saleHref: string;
}

export const DEFAULT_SECTIONS: SectionsCfg = { version: 1, mode: "auto", order: SCHEDULE[1].order, hidden: [], saleOn: false, saleHref: "" };

/** Месяц по Москве: смена порядка 1-го числа в полночь МСК, а не по часам сервера */
export const mskMonth = (d: Date) => Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Moscow", month: "numeric" }).format(d));

export const periodFor = (d: Date) => SCHEDULE.find((p) => p.months.includes(mskMonth(d))) ?? SCHEDULE[1];

const isTile = (v: unknown): v is TileId => typeof v === "string" && v in TILES;
const okHref = (h: string) => /^\/[\w\-/?=&%.#]*$/.test(h) || /^https:\/\/[\w.-]+(\/[\w\-/?=&%.#]*)?$/.test(h);

/** Плитки в нужном порядке: расписание или ручной порядок, без скрытых; «Распродажа» — только со ссылкой */
export function tilesFor(cfg: SectionsCfg, now: Date): Tile[] {
  const base = cfg.mode === "manual" ? cfg.order : periodFor(now).order;
  const order = [...base, ...TILE_IDS.filter((id) => !base.includes(id))]; // новые плитки не теряются
  return order
    .filter((id) => !cfg.hidden.includes(id))
    .filter((id) => id !== "sale" || (cfg.saleOn && !!cfg.saleHref))
    .map((id) => ({ id, ...TILES[id], href: id === "sale" ? cfg.saleHref : TILES[id].href }));
}

/** Проверка того, что пришло из админки или из файла: неизвестное отбрасываем, порядок без дублей */
export function normalizeSections(input: unknown): { data: SectionsCfg; error?: string } {
  const x = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const order = Array.isArray(x.order) ? [...new Set(x.order.filter(isTile))] : DEFAULT_SECTIONS.order;
  const hidden = Array.isArray(x.hidden) ? [...new Set(x.hidden.filter(isTile))] : [];
  const saleHref = typeof x.saleHref === "string" ? x.saleHref.trim().slice(0, 300) : "";
  const data: SectionsCfg = {
    version: x.version === 2 || x.version === "2" ? 2 : 1,
    mode: x.mode === "manual" ? "manual" : "auto",
    order: [...order, ...TILE_IDS.filter((id) => !order.includes(id))],
    hidden,
    saleOn: x.saleOn === true || x.saleOn === "on",
    saleHref,
  };
  if (saleHref && !okHref(saleHref)) return { data: { ...data, saleHref: "" }, error: "Ссылка «Распродажи» — адрес страницы сайта (/shiny/...) или https://" };
  if (data.saleOn && !saleHref) return { data, error: "Чтобы показать «Распродажу», укажите, куда она ведёт" };
  return { data };
}
