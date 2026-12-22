import type { Season, Tire } from "./types";
import { slugify } from "./catalog";
import { lineOf } from "./model-line";

/**
 * Страницы моделей шин: /shiny/<бренд>/<модель>/ — все размеры одной модели (например «Ikon Autograph Ice 9»).
 * По моделям ищут много (Вордстат, СПб, 18.12: «pirelli ice zero» 5,8 тыс./мес, «ikon autograph ice 9» 1,2 тыс.,
 * «ikon character ice 8» 1,1 тыс.), а у нас была только карточка одного размера.
 * Версия «… SUV» (и «… FR SUV») — та же модель для кроссоверов: объединяем в одну страницу, как её и ищут.
 * Чистые функции, без чтения каталога — тестируются отдельно.
 */

export { lineOf };

/** Название линейки без повтора первого слова бренда: бренд «Ikon Tyres», модель «Ikon Autograph Ice 9» → «Autograph Ice 9» */
export function lineName(brand: string, model: string): string {
  const line = lineOf(model);
  const first = brand.trim().split(/\s+/)[0] ?? "";
  return first && line.toLowerCase().startsWith(first.toLowerCase() + " ") ? line.slice(first.length + 1) : line;
}

/** Слаги, которые заняты сегментами каталога (сезон, шипы, диаметр, размер) — такая модель страницы не получает */
const RESERVED = /^(zimnie|letnie|vsesezonnye|shipovannye|neshipovannye|r\d{2}|\d{3}-\d{2}-r\d{2})$/;

export const modelSlug = (brand: string, model: string) => slugify(lineName(brand, model));
export const modelPath = (brandSlug: string, brand: string, model: string) => `/shiny/${brandSlug}/${modelSlug(brand, model)}/`;

export interface ModelLine {
  slug: string;
  brandSlug: string;
  brand: string;
  /** «Autograph Ice 9» — без бренда */
  line: string;
  /** «Ikon Tyres Autograph Ice 9» */
  name: string;
  season: Season;
  /** шипы: true — все шипованные, false — все без шипов, null — есть и те и другие */
  studded: boolean | null;
  hasSuv: boolean;
  items: Tire[];
  min: number;
  max: number;
}

/** Модели бренда, от дешёвых; позиции в модели — по диаметру, ширине, цене */
export function brandModels(list: Tire[], brandSlug: string): ModelLine[] {
  const m = new Map<string, ModelLine>();
  for (const t of list) {
    if (t.brandSlug !== brandSlug) continue;
    const slug = modelSlug(t.brand, t.model);
    if (!slug || RESERVED.test(slug)) continue;
    const x = m.get(slug);
    if (!x) {
      const line = lineName(t.brand, t.model);
      m.set(slug, { slug, brandSlug, brand: t.brand, line, name: `${t.brand} ${line}`, season: t.season, studded: t.studded, hasSuv: lineOf(t.model) !== t.model, items: [t], min: t.price, max: t.price });
    } else {
      x.items.push(t);
      x.min = Math.min(x.min, t.price);
      x.max = Math.max(x.max, t.price);
      if (x.studded !== t.studded) x.studded = null;
      if (lineOf(t.model) !== t.model) x.hasSuv = true;
    }
  }
  for (const x of m.values()) x.items.sort((a, b) => a.diameter - b.diameter || a.width - b.width || a.profile - b.profile || a.price - b.price);
  return [...m.values()].sort((a, b) => a.min - b.min);
}

export const findModel = (list: Tire[], brandSlug: string, slug: string) => brandModels(list, brandSlug).find((x) => x.slug === slug) ?? null;

/**
 * Страница «модель + диаметр»: /shiny/<бренд>/<модель>/r18/. Хвост запросов по модели — диаметр
 * (Вордстат, СПб, 22.12: «pirelli ice zero r18» 492/мес, «r17» 441, «r20» 382; «ikon autograph ice 9 r17» 52).
 */
export const modelDiamPath = (m: Pick<ModelLine, "brandSlug" | "slug">, d: number) => `/shiny/${m.brandSlug}/${m.slug}/r${d}/`;

/** Та же модель, только позиции одного диаметра (цены, шипы, SUV пересчитаны); нет такого диаметра — null */
export function modelAtDiameter(m: ModelLine, d: number): ModelLine | null {
  const items = m.items.filter((t) => t.diameter === d);
  if (!items.length) return null;
  const prices = items.map((t) => t.price);
  const studded = new Set(items.map((t) => t.studded)).size > 1 ? null : items[0].studded;
  return { ...m, items, min: Math.min(...prices), max: Math.max(...prices), studded, hasSuv: items.some((t) => lineOf(t.model) !== t.model) };
}

/** Диаметры модели: число позиций и цена «от», по возрастанию */
export function modelDiameters(m: ModelLine): { d: number; count: number; min: number }[] {
  const out = new Map<number, { d: number; count: number; min: number }>();
  for (const t of m.items) {
    const x = out.get(t.diameter);
    if (!x) out.set(t.diameter, { d: t.diameter, count: 1, min: t.price });
    else { x.count++; x.min = Math.min(x.min, t.price); }
  }
  return [...out.values()].sort((a, b) => a.d - b.d);
}

/** Страницу «модель + диаметр» индексируем, если в диаметре не меньше `min` позиций и у модели больше одного диаметра
 *  (иначе она повторяет страницу модели) */
export const modelDiamIndexable = (m: ModelLine, d: number, min: number) => {
  const ds = modelDiameters(m);
  return ds.length > 1 && (ds.find((x) => x.d === d)?.count ?? 0) >= min;
};
