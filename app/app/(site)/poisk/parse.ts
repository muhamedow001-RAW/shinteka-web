import { brandsInStock, catalog, applyFilter, filterPath, type Filter } from "@/lib/catalog";
import type { Season, Tire } from "@/lib/types";

// Русские написания брендов → slug каталога (люди часто пишут кириллицей)
const BRAND_ALIASES: Record<string, string> = {
  икон: "ikon", айкон: "ikon", кордиант: "cordiant", виатти: "viatti", кумхо: "kumho",
  йокогама: "yokohama", йокохама: "yokohama", ханкук: "hankook", нокиан: "nokian", мишлен: "michelin",
  континенталь: "continental", бриджстоун: "bridgestone", пирелли: "pirelli", тойо: "toyo", гудиер: "goodyear",
};

const SEASON_WORDS: [RegExp, Season][] = [
  [/всесез|all ?season/, "allseason"],
  [/зим|winter/, "winter"],
  [/лет|summer/, "summer"],
];

const okSize = (w: number, p: number, d: number) => w >= 125 && w <= 355 && w % 5 === 0 && p >= 25 && p <= 90 && d >= 12 && d <= 24;

/** Нижний регистр, ё→е, всё кроме букв и цифр — пробел */
export const words = (q: string) =>
  q.slice(0, 100).toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, " ").trim();

/** Размер или диаметр из строки: 205/55 R16, 205 55 16, 205-55-16, 2055516, 205/55ZR16, r16 (в т.ч. кириллическая «р») */
export function parseSize(q: string): Pick<Filter, "width" | "profile" | "diameter"> | null {
  const s = words(q).replace(/р/g, "r");
  const full = s.match(/(?:^|\D)(\d{3}) ?(\d{2}) ?z?r? ?(\d{2})(?!\d)/);
  if (full) {
    const [w, p, d] = [+full[1], +full[2], +full[3]];
    if (okSize(w, p, d)) return { width: w, profile: p, diameter: d };
  }
  const diam = s.match(/(?:^|[^a-z\d])r ?(\d{2})(?!\d)/);
  if (diam && +diam[1] >= 12 && +diam[1] <= 24) return { diameter: +diam[1] };
  return null;
}

export function parseBrand(q: string): string | undefined {
  const tokens = words(q).split(" ");
  for (const t of tokens) {
    const slug = brandsInStock().some((b) => b.slug === t) ? t : BRAND_ALIASES[t];
    if (slug && brandsInStock().some((b) => b.slug === slug)) return slug;
  }
  return undefined;
}

/** Куда вести запрос: путь посадочной (если в строке есть размер/диаметр) или null — тогда ищем по тексту */
export function landingFor(q: string): string | null {
  const size = parseSize(q);
  if (!size) return null;
  const s = words(q);
  const f: Filter = { ...size };
  const season = SEASON_WORDS.find(([re]) => re.test(s))?.[1];
  if (season) f.season = season;
  if (/нешип|липуч/.test(s)) f.studded = false;
  else if (/шип/.test(s)) f.studded = true;
  if (f.studded !== undefined) f.season = "winter";
  const brand = parseBrand(q);
  if (brand) f.brand = brand;
  // если уточнения дают пустую выдачу — откатываемся к одному размеру (пустая посадочная бесполезна)
  return filterPath(applyFilter(f).length ? f : size);
}

/** Только бренд без других слов («nokian», «кордиант») → посадочная бренда */
export function brandLandingFor(q: string): string | null {
  const tokens = words(q).split(" ").filter(Boolean);
  const brand = parseBrand(q);
  if (!brand || tokens.length !== 1 || !applyFilter({ brand }).length) return null;
  return filterPath({ brand });
}

/** Поиск по бренду и модели: каждое слово запроса должно встретиться в «бренд модель» */
export function searchText(q: string): Tire[] {
  const brand = parseBrand(q);
  const rest = words(q).split(" ").filter((w) => w && w !== brand && !BRAND_ALIASES[w]);
  if (!brand && !rest.length) return [];
  return catalog().filter((t) => {
    if (brand && t.brandSlug !== brand) return false;
    const hay = words(`${t.brand} ${t.model}`);
    const compact = hay.replace(/ /g, "");
    return rest.every((w) => hay.includes(w) || compact.includes(w));
  }).sort((a, b) => a.price - b.price);
}
