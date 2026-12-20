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
