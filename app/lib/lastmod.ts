import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { CARS, MAKES, carPath, carTires, makeCars, makePath, type Car } from "./cars";
import { applyFilter, catalog, parseSegments, totalQty } from "./catalog";
import { findModel, modelAtDiameter } from "./models";
import type { Tire } from "./types";

/**
 * Дата последнего изменения страниц каталога для карты сайта (data/lastmod.json): адрес → отпечаток содержимого и время,
 * когда отпечаток изменился. Каталог — тысячи страниц, а меняется за обмен малая часть: с честной датой робот
 * перечитывает только изменившиеся, а не обходит всё подряд. Дату не выдумываем: первая встреча страницы или смена
 * состава, цены, наличия — больше ничего её не двигает (перезапуск сайта и сборка — тоже нет).
 */
export interface Stamp { sig: string; at: string }
export type LastmodFile = Record<string, Stamp>;

const file = () => path.join(path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data"), "lastmod.json");
const mark = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 12);

/** Отпечаток набора шин: какие позиции, по какой цене, есть ли в наличии. Точное число остатка дату не двигает. */
export const tiresSig = (items: Tire[]): string => mark(items.map((t) => `${t.slug}:${t.price}:${totalQty(t) > 0 ? 1 : 0}`).sort().join("|"));

/** Шины, от которых зависит страница /shiny/…: посадочная по фильтру, модель или «модель + диаметр» */
export function tiresOfPath(p: string, list: Tire[] = catalog()): Tire[] {
  const segs = p.replace(/^\/shiny\//, "").split("/").filter(Boolean);
  const f = parseSegments(segs);
  if (f) return applyFilter(f);
  if (segs.length < 2 || segs.length > 3) return [];
  const m = findModel(list, segs[0], segs[1]);
  if (!m) return [];
  const d = segs[2]?.match(/^r(\d{2})$/);
  return segs[2] ? (d ? modelAtDiameter(m, +d[1])?.items ?? [] : []) : m.items;
}

/** Страница машины или марки: подходящие шины + когда последний раз сверяли размеры и давление */
const carsSig = (cars: Car[], list: Tire[]) =>
  mark(`${tiresSig(cars.flatMap((c) => c.sizes.flatMap((x) => carTires(x, list))))}|${cars.map((c) => `${c.slug}:${c.checked}:${c.pressure?.checked ?? ""}`).join("|")}`);

/** Отпечатки всех страниц каталога: посадочные из карты сайта, машины и марки, карточки шин */
export function currentSigs(landings: string[], list: Tire[] = catalog()): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of landings) out[p] = tiresSig(tiresOfPath(p, list));
  for (const c of CARS) out[carPath(c)] = carsSig([c], list);
  for (const m of MAKES) out[makePath(m)] = carsSig(makeCars(m), list);
  for (const t of list) out[`/shina/${t.slug}/`] = tiresSig([t]);
  return out;
}

/** Новая страница или сменился отпечаток — ставим время; остальное не трогаем. Ушедшие страницы забываем. (Чистая функция.) */
export function mergeLastmod(prev: LastmodFile, sigs: Record<string, string>, now: string): LastmodFile {
  const out: LastmodFile = {};
  for (const [p, sig] of Object.entries(sigs)) out[p] = prev[p]?.sig === sig ? prev[p] : { sig, at: now };
  return out;
}

function read(): LastmodFile {
  try { return JSON.parse(fs.readFileSync(file(), "utf8")) as LastmodFile; } catch { return {}; }
}

let memo: { list: Tire[]; file: string; n: number; data: LastmodFile } | null = null;

/**
 * Обновить даты под текущий каталог и вернуть их. Зовут обмен с Tires Sync (сразу после изменения) и карта сайта.
 * Пока каталог тот же — отдаём из памяти, файл пишем только при изменениях. Сбой записи карте сайта не мешает.
 */
export function stampLastmod(landings: string[], now = new Date()): LastmodFile {
  const list = catalog();
  if (memo && memo.list === list && memo.file === file() && memo.n === landings.length) return memo.data;
  const prev = read();
  const next = mergeLastmod(prev, currentSigs(landings, list), now.toISOString().slice(0, 19) + "Z");
  if (JSON.stringify(next) !== JSON.stringify(prev)) {
    try {
      const tmp = `${file()}.${process.pid}.tmp`;
      fs.mkdirSync(path.dirname(tmp), { recursive: true });
      fs.writeFileSync(tmp, JSON.stringify(next), "utf8");
      fs.renameSync(tmp, file());
    } catch (e) {
      console.warn("lastmod: не записан", e instanceof Error ? e.message : e);
    }
  }
  memo = { list, file: file(), n: landings.length, data: next };
  return next;
}
