/**
 * Страницы брендов (по образцу ikontyres, указание владельца 01.12): описание + поиск только по бренду.
 * Описание пишет владелец в админке «Бренды» (или SEO-агент → одобрение). Пока описания нет —
 * показываем только факты из каталога: модели, сезоны, цены, страна производства. Выдуманного не пишем.
 */
import type { Season, Tire } from "./types";
import { lineOf } from "./model-line";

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

export interface QuickAnswer { q: string; a: string }

const rubS = (n: number) => `${n.toLocaleString("ru-RU")} ₽`;
const pl = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? few : many;
};

/**
 * «Коротко о бренде» — короткие ответы для быстрых ответов поисковиков (указание владельца 04.12).
 * Только факты: первое предложение одобренного описания и данные каталога. Выдуманного не пишем.
 */
export function brandQuick(bs: BrandSummary, about: string | undefined, points: string[]): QuickAnswer[] {
  const out: QuickAnswer[] = [];
  const first = (about ?? "").split(/\n{2,}/)[0]?.match(/^.+?[.!?](?=\s|$)/)?.[0];
  if (first) out.push({ q: `Что за бренд ${bs.name}?`, a: first });
  const nm = bs.models.length, nz = bs.sizes.length;
  out.push({
    q: `Сколько стоят шины ${bs.name}?`,
    a: bs.min === bs.max
      ? `${rubS(bs.min)} за штуку.`
      : `От ${rubS(bs.min)} до ${rubS(bs.max)} за штуку: в наличии ${nm} ${pl(nm, "модель", "модели", "моделей")} в ${nz} ${pl(nz, "размере", "размерах", "размерах")}.`,
  });
  const kinds = [
    bs.models.some((m) => m.season === "winter" && m.studded) && "зимние шипованные",
    bs.models.some((m) => m.season === "winter" && !m.studded) && "зимние нешипованные",
    bs.seasons.summer > 0 && "летние",
    bs.seasons.allseason > 0 && "всесезонные",
  ].filter(Boolean) as string[];
  const names = bs.models.slice(0, 5).map((m) => m.model).join(", ");
  out.push({ q: `Какие шины ${bs.name} есть в наличии?`, a: `${kinds.join(", ").replace(/^./, (c) => c.toUpperCase())}. Модели: ${names}${nm > 5 ? " и другие" : ""}.` });
  const ds = [...new Set(bs.sizes.map((z) => z.diameter))];
  out.push({ q: `Какие диаметры шин ${bs.name} есть?`, a: ds.length > 1 ? `От R${Math.min(...ds)} до R${Math.max(...ds)}.` : `R${ds[0]}.` });
  const where = points.length ? `заберите на точке (${points.join(", ")}) или закажите доставку по СПб и Ленинградской области` : "закажите доставку по СПб и Ленинградской области";
  out.push({ q: `Где купить шины ${bs.name} в Петербурге?`, a: `В Шинтеке: оформите заказ на сайте, ${where}. Оплата при получении, монтаж — в день покупки.` });
  return out;
}

/** Короткие ответы для бренда, которого сейчас нет в наличии: только описание и подтверждённые факты магазина */
export function brandQuickNoStock(name: string, about: string | undefined, points: string[]): QuickAnswer[] {
  const out: QuickAnswer[] = [];
  const first = (about ?? "").split(/\n{2,}/)[0]?.match(/^.+?[.!?](?=\s|$)/)?.[0];
  if (first) out.push({ q: `Что за бренд ${name}?`, a: first });
  out.push({ q: `Есть ли шины ${name} в наличии?`, a: `Сейчас шин ${name} в наличии нет: ассортимент обновляется каждую неделю. Посмотрите шины нужного размера в каталоге или позвоните — подскажем по наличию.` });
  const where = points.length ? `заберите на точке (${points.join(", ")}) или закажите доставку по СПб и Ленинградской области` : "закажите доставку по СПб и Ленинградской области";
  out.push({ q: `Где купить шины в Петербурге?`, a: `В Шинтеке: оформите заказ на сайте, ${where}. Оплата при получении, монтаж — в день покупки.` });
  return out;
}
