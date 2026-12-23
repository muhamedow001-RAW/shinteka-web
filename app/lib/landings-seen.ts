import fs from "node:fs";
import path from "node:path";
import { applyFilter, filterPath, MIN_LANDING, sizesList, type Filter } from "./catalog";
import type { Season, Tire } from "./types";

/**
 * Память о посадочных «сезон + размер» и «сезон + диаметр» (data/landings-seen.json) — как у моделей (models-seen.ts).
 * Летом у поставщика нет зимних шин, зимой — летних: без памяти страница «Летние шины R16» каждую осень закрывалась бы
 * от поиска и каждую весну начинала с нуля. Была хоть раз с ≥ MIN_LANDING позициями → остаётся в поиске ещё год.
 */
export interface SeenLanding { count: number; seenAt: string }
export type LandingsFile = Record<string, SeenLanding>;

const KEEP_DAYS = 365;
const file = () => path.join(path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data"), "landings-seen.json");
const SEASONS: Season[] = ["winter", "summer"]; // всесезонные не продвигаем (решение 03.12)

/** Для каких страниц ведём память: сезон + размер или диаметр, без бренда и шипов */
export const remembered = (f: Filter) => !!f.season && SEASONS.includes(f.season) && (!!f.width || !!f.diameter) && !f.brand && f.studded === undefined;

/** Добавить к памяти страницы, на которых сейчас достаточно шин (чистая функция) */
export function mergeLandings(prev: LandingsFile, list: Tire[], today: string): LandingsFile {
  const out: LandingsFile = { ...prev };
  const sizes = [...new Map(list.map((t) => [`${t.width}-${t.profile}-${t.diameter}`, { width: t.width, profile: t.profile, diameter: t.diameter }])).values()];
  const diams = [...new Set(list.map((t) => t.diameter))].map((diameter) => ({ diameter }));
  for (const season of SEASONS) for (const s of [...sizes, ...diams]) {
    const f: Filter = { season, ...s };
    const n = applyFilter(f, list).length;
    if (n >= MIN_LANDING) out[filterPath(f)] = { count: Math.max(prev[filterPath(f)]?.count ?? 0, n), seenAt: today };
  }
  return out;
}

let cache: { file: string; mtime: number; data: LandingsFile } | null = null;
function read(): LandingsFile {
  try {
    const mtime = fs.statSync(file()).mtimeMs;
    if (cache?.mtime !== mtime || cache.file !== file()) cache = { file: file(), mtime, data: JSON.parse(fs.readFileSync(file(), "utf8")) as LandingsFile };
    return cache.data;
  } catch {
    return {};
  }
}

/** Запомнить посадочные каталога (вызывает обмен с Tires Sync). Пишет, только если что-то изменилось. */
export function rememberLandings(list: Tire[], today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10)): void {
  const prev = read();
  const json = JSON.stringify(mergeLandings(prev, list, today));
  if (json === JSON.stringify(prev)) return;
  const tmp = `${file()}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, json, "utf8");
  fs.renameSync(tmp, file());
}

const fresh = (x?: SeenLanding) => !!x && Date.now() - Date.parse(x.seenAt) < KEEP_DAYS * 864e5;
/** Страница недавно была полной — оставить в поиске, даже если сейчас шин мало или нет */
export const landingKept = (f: Filter): boolean => remembered(f) && fresh(read()[filterPath(f)]);
/** Все такие страницы — для карты сайта */
export const keptLandings = (): string[] => Object.entries(read()).filter(([, x]) => fresh(x)).map(([p]) => p);
/** Размер есть в каталоге в другом сезоне — куда предложить перейти с пустой страницы */
export const otherSeason = (f: Filter): Filter | null => {
  if (!f.width && !f.diameter) return null; // «Летние шины» целиком: предлагать нечего, раньше кнопка писала «Rundefined»
  const rest: Filter = { width: f.width, profile: f.profile, diameter: f.diameter };
  return f.season && (f.width ? sizesList().some((s) => s.width === f.width && s.profile === f.profile && s.diameter === f.diameter) : true) && applyFilter(rest).length ? rest : null;
};
