import fs from "node:fs";
import path from "node:path";
import { photoFile } from "./photo-url";
import { firstImage, mapCatalog } from "./sync/map";
import type { Tire } from "./types";
import type { TsPoint, TsTire } from "./tires-sync/types";

/**
 * Каталог из Tires Sync для страниц (CATALOG_SOURCE=ts): синхронное чтение локальной копии data/ts-catalog.json.
 * Копию обновляет /api/ts/sync (cron, вебхук catalog.changed); здесь — перечитываем, когда меняется файл
 * (проверка mtime не чаще раза в 2 с), поэтому новые цены и остатки видны без перезапуска и пересборки.
 * Нет файла или он битый — пустой каталог (а не демо: демо-шины покупателю показывать нельзя).
 */
const DIR = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data");
const FILES = ["ts-catalog.json", "ts-points.json", "points.json"];
let cache: { key: string; day: string; list: Tire[]; photos: Map<string, string> } | null = null;
let checkedAt = 0;

const mskToday = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const readJson = <T,>(name: string, fallback: T): T => {
  try {
    return JSON.parse(fs.readFileSync(path.join(DIR(), name), "utf8")) as T;
  } catch {
    return fallback;
  }
};

/** Каталог сразу после записи копии (без паузы в 2 с) — для обмена */
export function freshTsCatalog(): Tire[] | null {
  checkedAt = 0;
  return tsCatalog();
}

export function tsCatalog(): Tire[] | null {
  if (process.env.CATALOG_SOURCE !== "ts") return null;
  const now = Date.now();
  if (cache && now - checkedAt < 2000) return cache.list;
  checkedAt = now;
  const key = FILES.map((f) => {
    try {
      return fs.statSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ DIR(), f)).mtimeMs;
    } catch {
      return 0;
    }
  }).join("|");
  const day = mskToday();
  if (cache && cache.key === key && cache.day === day) return cache.list;
  const file = readJson<{ items?: Record<string, TsTire> }>("ts-catalog.json", {});
  const points = readJson<TsPoint[]>("ts-points.json", []);
  const sitePoints = readJson<{ id: string; name: string }[]>("points.json", []);
  const list = mapCatalog(Object.values(file.items ?? {}), points, day, sitePoints);
  // имя файла фото → исходный адрес: нужен только серверу, на страницы не попадает
  const photos = new Map<string, string>();
  for (const t of Object.values(file.items ?? {})) {
    const src = firstImage(t.images);
    if (src) photos.set(photoFile(t.id, src), src);
  }
  cache = { key, day, list, photos };
  return list;
}

export function tsPhotoSources(): Map<string, string> {
  return tsCatalog() ? cache!.photos : new Map();
}
