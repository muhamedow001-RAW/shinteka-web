/**
 * Страницы брендов (по образцу ikontyres, указание владельца 01.12): описание + поиск только по бренду.
 * Описание пишет владелец в админке «Бренды» (или SEO-агент → одобрение). Пока описания нет —
 * показываем только факты из каталога: модели, сезоны, цены, страна производства. Выдуманного не пишем.
 */
import type { Season, Tire } from "./types";
import { lineOf } from "./model-line";
import type { Vars } from "./texts/types";

export interface BrandText {
  /** одна строка под заголовком */
  tagline: string;
  /** описание бренда, абзацы через пустую строку */
  about: string;
}
export type BrandTexts = Record<string, BrandText>;

export { SEED_BRANDS, brandKey } from "./brands-seed";

export interface BrandModel {
  model: string;
  season: Season;
  studded: boolean;
  min: number;
  count: number;
  /** самая дешёвая позиция — ссылка «от N ₽» */
  cheapest: string;
}

export interface BrandSummary {
  name: string;
  slug: string;
  count: number;
  min: number;
  max: number;
  countries: string[];
  seasons: Record<Season, number>;
  models: BrandModel[];
  sizes: { width: number; profile: number; diameter: number }[];
}

/** Сводка по бренду из каталога (чистая функция) */
export function brandSummary(items: Tire[], slug: string): BrandSummary | null {
  const own = items.filter((t) => t.brandSlug === slug);
  if (!own.length) return null;
  const seasons: Record<Season, number> = { winter: 0, summer: 0, allseason: 0 };
  const models = new Map<string, BrandModel>();
  const sizes = new Map<string, { width: number; profile: number; diameter: number }>();
  for (const t of own) {
    seasons[t.season]++;
    const line = lineOf(t.model); // «… SUV» — та же модель, как на страницах моделей
    const m = models.get(line);
    if (!m) models.set(line, { model: line, season: t.season, studded: t.studded, min: t.price, count: 1, cheapest: t.slug });
    else {
      m.count++;
      if (t.price < m.min) Object.assign(m, { min: t.price, cheapest: t.slug });
    }
    sizes.set(`${t.width}-${t.profile}-${t.diameter}`, { width: t.width, profile: t.profile, diameter: t.diameter });
  }
  const prices = own.map((t) => t.price);
  const order: Record<Season, number> = { winter: 0, summer: 1, allseason: 2 };
  return {
    name: own[0].brand,
    slug,
    count: own.length,
    min: Math.min(...prices),
    max: Math.max(...prices),
    countries: [...new Set(own.map((t) => t.country).filter(Boolean))].sort(),
    seasons,
    models: [...models.values()].sort((a, b) => order[a.season] - order[b.season] || a.min - b.min),
    sizes: [...sizes.values()].sort((a, b) => a.diameter - b.diameter || a.width - b.width || a.profile - b.profile),
  };
}

const cut = (s: unknown, n: number) => String(s ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim().slice(0, n);

/** Проверка ввода из админки: только известные бренды, длины ограничены */
export function normalizeBrandTexts(input: unknown, known: string[]): BrandTexts | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const out: BrandTexts = {};
  for (const [slug, v] of Object.entries(input as Record<string, unknown>)) {
    if (!known.includes(slug) || !v || typeof v !== "object") continue;
    const r = v as Record<string, unknown>;
    const tagline = cut(r.tagline, 160).replace(/\s+/g, " ");
    const about = cut(r.about, 3000);
    if (tagline || about) out[slug] = { tagline, about };
  }
  return out;
}

const rubS = (n: number) => `${n.toLocaleString("ru-RU")} ₽`;
const pl = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? few : many;
};

/**
 * Данные для текстов страницы бренда (lib/texts/pages/catalog.ts, «brend»): «Коротко о бренде», вопросы.
 * Только факты: первое предложение одобренного описания и данные каталога. Чего нет — null, и предложение с этим не показывается.
 */
export function brandVars(b: BrandSummary | { name: string }, about: string | undefined, points: string[]): Vars {
  const common: Vars = {
    "бренд": b.name,
    "что за бренд": (about ?? "").split(/\n{2,}/)[0]?.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? null,
    "как забрать": points.length ? `заберите на точке (${points.join(", ")}) или закажите доставку по СПб и Ленинградской области` : "закажите доставку по СПб и Ленинградской области",
  };
  if (!("models" in b)) return common;
  const nm = b.models.length, nz = b.sizes.length;
  const kinds = [
    b.models.some((m) => m.season === "winter" && m.studded) && "зимние шипованные",
    b.models.some((m) => m.season === "winter" && !m.studded) && "зимние нешипованные",
    b.seasons.summer > 0 && "летние",
    b.seasons.allseason > 0 && "всесезонные",
  ].filter(Boolean) as string[];
  const ds = [...new Set(b.sizes.map((z) => z.diameter))];
  const models = `${nm} ${pl(nm, "модель", "модели", "моделей")}`;
  return {
    ...common,
    "моделей": models, "позиций": `${b.count} ${pl(b.count, "позиция", "позиции", "позиций")}`, "цена": rubS(b.min),
    "цены": b.min === b.max ? rubS(b.min) : `От ${rubS(b.min)} до ${rubS(b.max)}`,
    "сколько": b.min === b.max ? "" : `: в наличии ${models} в ${nz} ${pl(nz, "размере", "размерах", "размерах")}`,
    "какие": kinds.join(", ").replace(/^./, (c) => c.toUpperCase()),
    "модели": `${b.models.slice(0, 5).map((m) => m.model).join(", ")}${nm > 5 ? " и другие" : ""}`,
    "диаметры": ds.length > 1 ? `От R${Math.min(...ds)} до R${Math.max(...ds)}` : `R${ds[0]}`,
    "страна": b.countries.length ? b.countries.join(", ") : null,
  };
}
