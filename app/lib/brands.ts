/**
 * Страницы брендов (по образцу ikontyres, указание владельца 01.12): описание + поиск только по бренду.
 * Описание пишет владелец в админке «Бренды» (или SEO-агент → одобрение). Пока описания нет —
 * показываем только факты из каталога: модели, сезоны, цены, страна производства. Выдуманного не пишем.
 */
import type { Season, Tire } from "./types";

export interface BrandText {
  /** одна строка под заголовком */
  tagline: string;
  /** описание бренда, абзацы через пустую строку */
  about: string;
}
export type BrandTexts = Record<string, BrandText>;

/**
 * Описания из docs/brands-drafts.md — владелец одобрил 01.12. Сомнительные факты (пометки «проверить») убраны:
 * оставлено только общеизвестное о производителе. Страна производства конкретной шины — в её карточке.
 */
export const SEED_BRANDS: BrandTexts = {
  ikon: {
    tagline: "Шины северной школы, которые делают в Ленинградской области.",
    about: "Ikon Tyres — российский бренд, появившийся в 2023 году на базе бывшего завода Nokian Tyres во Всеволожске (Ленинградская область). Модели продолжают линейки, давно знакомые водителям Северо-Запада: зимние Character Ice и Autograph Snow, летние Nordman.\n\nШины рассчитаны на северную зиму — каша, гололёд, перепады около нуля, то есть на петербургские условия. Шипованные модели — для пригородных и загородных поездок, нешипованные («липучка») — для города.",
  },
  cordiant: {
    tagline: "Российские шины для повседневной езды по городу и трассе.",
    about: "Cordiant — российский бренд шин. В линейке — зимние шипованные и нешипованные модели и летние шины для легковых автомобилей и кроссоверов.\n\nПопулярные зимние модели Snow Cross и летние Comfort рассчитаны на обычные городские и трассовые условия.",
  },
  viatti: {
    tagline: "Российский бренд шин для легковых автомобилей и кроссоверов.",
    about: "Viatti — российский бренд шин. Линейка охватывает зимние шипованные и нешипованные модели и летние шины для легковых автомобилей и кроссоверов.\n\nЗимняя шипованная Brina Nordico рассчитана на снег, гололёд и укатанные дороги.",
  },
  kumho: {
    tagline: "Южнокорейский производитель с более чем полувековой историей.",
    about: "Kumho Tire — южнокорейская компания, основанная в 1960 году. Шины Kumho продаются по всему миру и устанавливаются на новые автомобили на заводах.\n\nВ линейке — зимние шины WinterCraft (шипованные и нешипованные) и летние Ecsta для легковых автомобилей.",
  },
  yokohama: {
    tagline: "Японский бренд с более чем вековой историей.",
    about: "Yokohama Rubber — японская компания, основанная в 1917 году.\n\nЗимняя линейка iceGuard — шипованные и нешипованные модели для зимы с частыми оттепелями и гололёдом. Летние BluEarth ориентированы на экономичность и комфорт.",
  },
  hankook: {
    tagline: "Южнокорейский бренд, один из крупнейших производителей шин в мире.",
    about: "Hankook Tire — южнокорейская компания, основанная в 1941 году, входит в число крупнейших шинных производителей мира. Шины Hankook ставят на новые автомобили многих марок.\n\nВ линейке — зимние Winter i*cept, летние Ventus и Kinergy, всесезонные Kinergy 4S для тех, кто не хочет переобуваться дважды в год.",
  },
};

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
    const m = models.get(t.model);
    if (!m) models.set(t.model, { model: t.model, season: t.season, studded: t.studded, min: t.price, count: 1, cheapest: t.slug });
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
