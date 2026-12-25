import { canonicalPath, isLightTruck, sizeFull, sizeSlug, totalQty, type Filter } from "./catalog";
import { lineName, lineOf, modelPath, modelSlug } from "./models";
import { tireKind, wheelFull, type Prices } from "./prices";
import { seasonRank } from "./season";
import type { Season, Tire } from "./types";

/**
 * Таблица «цена комплекта с монтажом» на страницах размера и диаметра.
 * Зачем: страницы размеров отличались друг от друга на 0–4 % текста (разбор 23.12), а покупатель сравнивает итог, а не цену шины.
 * Считается только из каталога и прайса — ничего вручную.
 */

/** Четыре такие шины + полный шиномонтаж; null — четырёх штук нет */
export const setWithMount = (p: Prices, t: Tire): number | null =>
  totalQty(t) >= 4 ? 4 * (t.price + wheelFull(p, tireKind(t), t.diameter, t.lightTruck)) : null;

/** Самая выгодная позиция: сначала те, которых хватает на комплект, — по итогу с монтажом; если таких нет — самая дешёвая */
function best(p: Prices, items: Tire[]): { t: Tire; set: number | null } {
  return items
    .map((t) => ({ t, set: setWithMount(p, t) }))
    .sort((a, b) => (a.set === null ? 1 : 0) - (b.set === null ? 1 : 0) || (a.set ?? a.t.price) - (b.set ?? b.t.price))[0];
}

export interface PriceRow { key: string; href: string; label: string; note: string; price: number; set: number | null; qty: number }

const kindOf = (t: Tire) => [
  t.season === "winter" ? (t.studded ? "с шипами" : "липучка") : t.season === "summer" ? "летняя" : "всесезонная",
  isLightTruck(t) ? "лёгкогрузовая C" : "", t.runflat ? "RunFlat" : "",
].filter(Boolean).join(", ");

const group = (items: Tire[], key: (t: Tire) => string) => {
  const m = new Map<string, Tire[]>();
  for (const t of items) m.set(key(t), [...(m.get(key(t)) ?? []), t]);
  return m;
};
const bySet = (a: PriceRow, b: PriceRow) => (a.set === null ? 1 : 0) - (b.set === null ? 1 : 0) || (a.set ?? a.price) - (b.set ?? b.price);

/** Страница размера: по строке на модель; сначала сезон покупки, внутри — от самого дешёвого комплекта */
export function modelRows(p: Prices, items: Tire[], now = new Date()): PriceRow[] {
  const season = new Map<string, Season>();
  // обычная и RunFlat, легковая и C — разные шины с разной ценой монтажа, в одну строку не сводим
  return [...group(items, (t) => `${t.brandSlug}/${modelSlug(t.brand, t.model)}/${kindOf(t)}`)].map(([key, list]) => {
    const { t, set } = best(p, list);
    season.set(key, t.season);
    return { key, href: modelPath(t.brandSlug, t.brand, t.model), label: `${t.brand} ${lineName(t.brand, lineOf(t.model))}`, note: kindOf(t), price: t.price, set, qty: totalQty(t) };
  }).sort((a, b) => seasonRank(season.get(a.key)!, now) - seasonRank(season.get(b.key)!, now) || bySet(a, b));
}

/** Страница диаметра: по строке на размер, по возрастанию ширины и профиля */
export function sizeRows(p: Prices, items: Tire[], f: Filter): PriceRow[] {
  return [...group(items, (t) => sizeSlug(t.width, t.profile, t.diameter))]
    .map(([key, all]) => {
      // в смешанном размере цену «от» показываем по легковым: C ставят на другие машины
      const cars = all.filter((t) => !isLightTruck(t));
      const list = cars.length ? cars : all;
      const { t, set } = best(p, list);
      const n = new Set(list.map((x) => `${x.brandSlug}/${modelSlug(x.brand, x.model)}`)).size;
      return { t, row: { key, href: canonicalPath({ ...f, width: t.width, profile: t.profile, diameter: t.diameter }), label: sizeFull(t), note: `${n} ${n % 10 === 1 && n % 100 !== 11 ? "модель" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "модели" : "моделей"}`, price: Math.min(...list.map((x) => x.price)), set, qty: totalQty(t) } };
    })
    .sort((a, b) => a.t.width - b.t.width || a.t.profile - b.t.profile)
    .map((x) => x.row);
}
