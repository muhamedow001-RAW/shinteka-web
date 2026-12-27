import fs from "node:fs";
import path from "node:path";
import { catalog, MIN_LANDING, sizeFull, slugify } from "./catalog";
import { fullModelName } from "./model-names";
import { brandModels, modelSlug, type ModelLine } from "./models";
import type { Season, Tire } from "./types";

/**
 * Память о моделях шин (data/models-seen.json): каталог поставщика меняется каждую неделю, и без неё страница модели
 * то появлялась бы, то отдавала 404 — терялись бы место в поиске и ссылки из статей. Пополняется после каждого обмена
 * с Tires Sync. Модель ушла из каталога → страница остаётся: «сейчас нет в наличии», размеры, похожие модели в наличии.
 * Через год без поступлений страница исчезает (404).
 */
export interface SeenModel {
  brandSlug: string;
  slug: string;
  brand: string;
  line: string;
  name: string;
  season: Season;
  studded: boolean | null;
  hasSuv: boolean;
  /** все размеры, которые были: «205/55 R16» */
  sizes: string[];
  /** сколько позиций было одновременно — больше всего; по нему страница индексируется постоянно, а не «то да, то нет» */
  count: number;
  /** начало адресов карточек (бренд + модель) — чтобы карточка проданной шины вела на страницу модели */
  cards: string[];
  /** последний день в каталоге, ГГГГ-ММ-ДД */
  seenAt: string;
}
export type SeenFile = Record<string, SeenModel>;

const KEEP_DAYS = 365;
const NAME = "models-seen.json";
const file = () => path.join(path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data"), NAME);
const cardPrefix = (t: Pick<Tire, "brand" | "model">) => `${slugify(t.brand)}-${slugify(t.model)}`;
const uniq = (a: string[]) => [...new Set(a)];

/** Записи под сокращением поставщика («sc-verde») — под полное название модели: иначе осталась бы вторая страница «нет в наличии» */
function renameSeen(prev: SeenFile): SeenFile {
  const out: SeenFile = {};
  for (const [key, m] of Object.entries(prev)) {
    const line = fullModelName(m.brandSlug, m.line);
    const slug = line === m.line ? m.slug : modelSlug(m.brand, line);
    const to = line === m.line ? key : `${m.brandSlug}/${slug}`;
    const x = out[to];
    out[to] = {
      ...m, ...(line === m.line ? {} : { slug, line, name: `${m.brand} ${line}` }),
      ...(x ? { sizes: uniq([...x.sizes, ...m.sizes]).sort(), cards: uniq([...x.cards, ...m.cards]).sort(), count: Math.max(x.count, m.count), hasSuv: x.hasSuv || m.hasSuv, seenAt: x.seenAt > m.seenAt ? x.seenAt : m.seenAt } : {}),
    };
  }
  return out;
}

/** Добавить к памяти модели из каталога (чистая функция) */
export function mergeSeen(prev: SeenFile, list: Tire[], today: string): SeenFile {
  const out = renameSeen(prev);
  for (const brandSlug of new Set(list.map((t) => t.brandSlug))) {
    for (const m of brandModels(list, brandSlug)) {
      const key = `${brandSlug}/${m.slug}`;
      const old = out[key];
      out[key] = {
        brandSlug, slug: m.slug, brand: m.brand, line: m.line, name: m.name, season: m.season, studded: m.studded,
        hasSuv: m.hasSuv || !!old?.hasSuv,
        sizes: uniq([...(old?.sizes ?? []), ...m.items.map(sizeFull)]).sort(),
        count: Math.max(old?.count ?? 0, m.items.length),
        cards: uniq([...(old?.cards ?? []), ...m.items.map(cardPrefix)]).sort(),
        seenAt: today,
      };
    }
  }
  return out;
}

let cache: { mtime: number; data: SeenFile } | null = null;
function readSeen(): SeenFile {
  try {
    const mtime = fs.statSync(file()).mtimeMs;
    if (cache?.mtime !== mtime) cache = { mtime, data: JSON.parse(fs.readFileSync(file(), "utf8")) as SeenFile };
    return cache.data;
  } catch {
    return {};
  }
}

/** Запомнить модели каталога (вызывает обмен с Tires Sync). Пишет, только если что-то изменилось. */
export function rememberModels(list: Tire[], today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10)): void {
  const prev = readSeen();
  const json = JSON.stringify(mergeSeen(prev, list, today));
  if (json === JSON.stringify(prev)) return;
  const tmp = `${file()}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, json, "utf8");
  fs.renameSync(tmp, file());
}

const fresh = (m: SeenModel) => Date.now() - Date.parse(m.seenAt) < KEEP_DAYS * 864e5;

/** Модель, которая была в каталоге, а сейчас её нет */
export function goneModel(brandSlug: string, slug: string, list: Tire[] = catalog()): SeenModel | null {
  const m = readSeen()[`${brandSlug}/${slug}`];
  if (!m || !fresh(m)) return null;
  return list.some((t) => t.brandSlug === brandSlug && modelSlug(t.brand, t.model) === slug) ? null : m;
}

/** Страницу модели индексируем, если в ней сейчас или когда-либо было не меньше MIN_LANDING позиций */
export const modelIndexable = (m: Pick<ModelLine, "brandSlug" | "slug" | "items">) =>
  m.items.length >= MIN_LANDING || (readSeen()[`${m.brandSlug}/${m.slug}`]?.count ?? 0) >= MIN_LANDING;

/** Индексируемые страницы моделей: в наличии и временно без наличия — для карты сайта и ссылок из статей */
export function modelPages(list: Tire[] = catalog()): { path: string; name: string }[] {
  const out = new Map<string, string>();
  for (const b of new Set(list.map((t) => t.brandSlug))) for (const m of brandModels(list, b)) if (modelIndexable(m)) out.set(`/shiny/${b}/${m.slug}/`, m.name);
  for (const m of Object.values(readSeen())) {
    const p = `/shiny/${m.brandSlug}/${m.slug}/`;
    if (m.count >= MIN_LANDING && !out.has(p) && goneModel(m.brandSlug, m.slug, list)) out.set(p, m.name);
  }
  return [...out].map(([p, name]) => ({ path: p, name }));
}

/** Карточка проданной шины (её адреса больше нет в каталоге) → страница её модели */
export function modelPathOfCard(cardSlug: string, list: Tire[] = catalog()): string | null {
  const prefix = cardSlug.match(/^(.+)-\d{3}-\d{2}-r\d{2}-/)?.[1];
  if (!prefix) return null;
  const t = list.find((x) => cardPrefix(x) === prefix);
  if (t) {
    const slug = modelSlug(t.brand, t.model);
    return brandModels(list, t.brandSlug).some((m) => m.slug === slug) ? `/shiny/${t.brandSlug}/${slug}/` : null;
  }
  const m = Object.values(readSeen()).find((x) => x.cards.includes(prefix) && fresh(x));
  return m ? `/shiny/${m.brandSlug}/${m.slug}/` : null;
}

/** Чем заменить: модели того же сезона (и с шипами / без), сначала того же бренда, дальше — от дешёвых */
export function similarModels(m: SeenModel, list: Tire[] = catalog(), limit = 8): ModelLine[] {
  const all = [...new Set(list.map((t) => t.brandSlug))].flatMap((b) => brandModels(list, b)).filter((x) => x.season === m.season);
  const rank = (x: ModelLine) => (m.studded === null || x.studded === null || x.studded === m.studded ? 0 : 2) + (x.brandSlug === m.brandSlug ? 0 : 1);
  return all.sort((a, b) => rank(a) - rank(b) || a.min - b.min).slice(0, limit);
}

