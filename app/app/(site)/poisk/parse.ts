import { allBrands, brandsInStock, catalog, applyFilter, filterPath, sizeSlug, type Filter } from "@/lib/catalog";
import { brandModels, modelPath, type ModelLine } from "@/lib/models";
import type { Season, Tire } from "@/lib/types";
import { carLanding } from "@/lib/cars";
import { brandFromRu, latinWord, oldName } from "@/lib/ru-names";

// Русские написания брендов → slug каталога (люди часто пишут кириллицей): основные — lib/ru-names.ts, здесь — бренды не из списка сайта
const BRAND_ALIASES: Record<string, string> = { нокиан: "nokian", мишлен: "michelin", континенталь: "continental", тойо: "toyo" };
const aliasOf = (w: string): string | undefined => brandFromRu(w) ?? BRAND_ALIASES[w];

/** Слова, которые не относятся к названию шины: «шины айкон характер купить в спб» → айкон характер */
const NOISE = /^(шин[аыу]?|резин[аыу]|покрышк[аиу]|колес[ао]|купить|цен[аы]|стоимость|отзывы?|недорого|дешево|наличи[ие]|спб|санкт|петербурге?|размер[аы]?|радиус[аы]?|ширин[аы]|в|на|с|и|для|suv|r)$/;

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
  const s = words(q).replace(/радиус[а-я]*/g, " радиус ").replace(/р(?!адиус)/g, "r").replace(/ +/g, " ");
  const full = s.match(/(?:^|\D)(\d{3}) ?(\d{2}) ?z?r? ?(\d{2})(?!\d)/);
  if (full) {
    const [w, p, d] = [+full[1], +full[2], +full[3]];
    if (okSize(w, p, d)) return { width: w, profile: p, diameter: d };
  }
  // «r16», «16 радиус», «радиус 16»
  const m = s.match(/(?:^|[^a-z\d])r ?(\d{2})(?!\d)/) ?? s.match(/(?:^|\D)(\d{2}) ?радиус/) ?? s.match(/радиус (\d{2})(?!\d)/);
  if (m && +m[1] >= 12 && +m[1] <= 24) return { diameter: +m[1] };
  return null;
}

const PARTIAL = /(^| )(\d{3})(?: (\d{2}))?(?: ?z?[rр] ?(\d{2}))?(?= |$)/;
/**
 * Неполный размер: «215», «215/65», «215 r16», «225 17», «r17 225». Так ищут чаще, чем полным размером.
 * Ширина шины всегда кончается на 5 — поэтому «Nord Frost 200» сюда не попадает. Полный размер — это parseSize.
 */
export function parsePartial(q: string): Pick<Filter, "width" | "profile" | "diameter"> | null {
  const size = parseSize(q);
  const m = size?.width ? null : words(q).match(PARTIAL);
  if (!m) return null;
  const width = +m[2], n = m[3] ? +m[3] : undefined;
  if (width % 10 !== 5 || width < 125 || width > 355) return null;
  // второе число: до 24 — диаметр, от 25 — профиль
  const byN = n !== undefined && n >= 12 && n <= 24 ? n : undefined;
  if (n !== undefined && !byN && (n < 25 || n > 90)) return null;
  const diameter = m[4] ? +m[4] : byN ?? size?.diameter;
  return { width, ...(n !== undefined && !byN ? { profile: n } : {}), ...(diameter ? { diameter } : {}) };
}

export function parseBrand(q: string): string | undefined {
  const tokens = words(q).split(" ");
  for (const t of tokens) {
    const slug = brandsInStock().some((b) => b.slug === t) ? t : aliasOf(t);
    if (slug && brandsInStock().some((b) => b.slug === slug)) return slug;
  }
  return undefined;
}

/** Что уточнили кроме размера: сезон, шипы, бренд */
export function saidFilter(q: string): Pick<Filter, "season" | "studded" | "brand"> {
  const s = words(q);
  const f: Pick<Filter, "season" | "studded" | "brand"> = {};
  const season = SEASON_WORDS.find(([re]) => re.test(s))?.[1];
  if (season) f.season = season;
  if (/нешип|липуч/.test(s)) f.studded = false;
  else if (/шип/.test(s)) f.studded = true;
  if (f.studded !== undefined) f.season = "winter";
  const brand = parseBrand(q);
  if (brand) f.brand = brand;
  return f;
}

/** Куда вести запрос: путь посадочной (если в строке есть размер/диаметр) или null — тогда ищем по тексту */
export function landingFor(q: string): string | null {
  let size = parseSize(q);
  if (parsePartial(q)) {
    const found = searchText(q);
    const sizes = foundSizes(found);
    // несколько размеров или названа модель — список на странице поиска; размер один — сразу на его страницу
    if (sizes.length > 1 || (found.length && modelQuery(q).need.some((w) => !/^\d+$/.test(w)))) return null;
    if (sizes.length === 1) size = { width: sizes[0].width, profile: sizes[0].profile, diameter: sizes[0].diameter };
  }
  if (!size) return null;
  const f: Filter = { ...size, ...saidFilter(q) };
  // если уточнения дают пустую выдачу — откатываемся к одному размеру (пустая посадочная бесполезна)
  return filterPath(applyFilter(f).length ? f : size);
}

/** Машина в запросе («шины на весту», «нива тревел 16») → размеры и цены для неё; полный размер важнее */
export const carLandingFor = (q: string): string | null => (parseSize(q)?.width ? null : carLanding(words(q).split(" ").filter(Boolean)));

/** Только бренд без других слов («nokian», «кордиант») → посадочная бренда */
export function brandLandingFor(q: string): string | null {
  const tokens = words(q).split(" ").filter(Boolean);
  const brand = parseBrand(q);
  if (!brand || tokens.length !== 1 || !applyFilter({ brand }).length) return null;
  return filterPath({ brand });
}

/** Прежнее название в запросе: «нокиан», «хакапелита 9» → чем это стало (для пояснения на странице поиска) */
export function renamed(q: string) {
  const o = oldName(words(q).split(" ").filter(Boolean));
  return o && brandsInStock().some((b) => b.slug === o.brand) ? o : null;
}

/** Разбор запроса о модели: бренд, прежнее название и слова модели (без размера, сезона и общих слов), как в каталоге */
function modelQuery(q: string) {
  const old = renamed(q);
  const brand = old?.brand ?? parseBrand(q);
  const part = parsePartial(q);
  const text = (old ? old.rest.join(" ") : words(q))
    .replace(part ? PARTIAL : /$^/, " ")
    .replace(/(^| )\d{3} ?\d{2} ?z?[rр]? ?\d{2}(?= |$)/g, " ")
    .replace(/(^| )[rр] ?\d{2}(?= |$)/g, " ");
  const need = text.split(" ")
    // другой бренд в запросе («пирелли формула айс») — не лишнее слово, а условие
    .filter((w) => w && w !== brand && (!brand || aliasOf(w) !== brand) && !NOISE.test(w) && !/шип|липуч|^зим|^лет|всесез/.test(w))
    .map((w) => aliasOf(w) ?? latinWord(w));
  return { old, brand, text, need, part };
}

/** Поиск по бренду и модели: каждое слово запроса должно встретиться в «бренд модель»; кириллица и прежние названия понимаются */
export function searchText(q: string): Tire[] {
  const { old, brand, text, need, part } = modelQuery(q);
  if (!brand && !need.length && !part) return [];
  const season = SEASON_WORDS.find(([re]) => re.test(text))?.[1];
  const studded = /нешип|липуч/.test(text) ? false : /шип/.test(text) ? true : undefined;
  const find = (list: string[]) => catalog().filter((t) => {
    if (brand && t.brandSlug !== brand) return false;
    // «scorpion verde all season»: у поставщика такая шина может числиться летней — верим названию модели
    if (season && t.season !== season && !(season === "allseason" && /all[- ]?season/i.test(t.model))) return false;
    if (studded !== undefined && t.studded !== studded) return false;
    if (part && (t.width !== part.width || (part.profile && t.profile !== part.profile) || (part.diameter && t.diameter !== part.diameter))) return false;
    const hay = words(`${t.brand} ${t.model}`);
    const tokens = hay.split(" ");
    const compact = hay.replace(/ /g, "");
    // число — целое слово или диаметр: «ice 1» — не Ice 10, «ice 9 18» — Ice 9 в R18
    return list.every((w) => (/^\d+$/.test(w) ? tokens.includes(w) || t.diameter === +w : hay.includes(w) || compact.includes(w)));
  }).sort((a, b) => a.price - b.price);
  if (!old) return find(need);
  // «хакапелита r3», «нордман 5»: такого обозначения у новых моделей может не быть — показываем всю линейку
  const line = old.line ? [old.line] : [];
  const exact = find([...line, ...need]);
  return exact.length ? exact : find(line);
}

/** Найденные шины по размерам — для запроса с неполным размером («шины 215»): от меньшего диаметра к большему */
export function foundSizes(found: Tire[]) {
  const by = new Map<string, Tire[]>();
  for (const t of found) {
    const k = sizeSlug(t.width, t.profile, t.diameter);
    by.set(k, [...(by.get(k) ?? []), t]);
  }
  return [...by].map(([slug, items]) => ({
    slug, items, width: items[0].width, profile: items[0].profile, diameter: items[0].diameter,
    min: Math.min(...items.map((t) => t.price)),
    models: new Set(items.map((t) => modelPath(t.brandSlug, t.brand, t.model))).size,
  })).sort((a, b) => a.diameter - b.diameter || a.width - b.width || b.profile - a.profile);
}

/** Найденные шины по моделям: ближе всего к запросу — первой («айс зеро» → Ice Zero, а не Ice Zero Friction), затем по выбору размеров */
export function foundModels(found: Tire[]): ModelLine[] {
  return [...new Set(found.map((t) => t.brandSlug))].flatMap((b) => brandModels(found, b))
    .sort((a, b) => words(a.line).split(" ").length - words(b.line).split(" ").length || b.items.length - a.items.length);
}

/** Запрос однозначно про одну модель («айкон автограф айс 9», «ikon autograph ice 9 r17») → её страница; иначе null */
export function modelLandingFor(q: string): string | null {
  const size = parseSize(q);
  const { old, need, part } = modelQuery(q);
  // прежнее название ведём в список: там пояснение, во что оно превратилось
  if (size?.width || part || old || !need.length) return null;
  const found = searchText(q);
  const paths = new Set(found.map((t) => modelPath(t.brandSlug, t.brand, t.model)));
  if (paths.size !== 1) return null;
  const path = [...paths][0];
  return size?.diameter && found.some((t) => t.diameter === size.diameter) ? `${path}r${size.diameter}/` : path;
}

/** Бренд есть на сайте, но сейчас не в наличии («кумхо винтер») → его страница: там описание и что есть взамен */
export function absentBrandFor(q: string): string | null {
  const stock = new Set(brandsInStock().map((b) => b.slug));
  const site = new Set(allBrands().map((b) => b.slug));
  const slug = words(q).split(" ").map((t) => (site.has(t) ? t : aliasOf(t))).find((x) => x && site.has(x) && !stock.has(x));
  return slug ? filterPath({ brand: slug }) : null;
}
