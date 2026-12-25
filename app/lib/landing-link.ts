import { applyFilter, canonicalFilter, canonicalPath, MIN_LANDING, type Filter } from "./catalog";
import { landingKept } from "./landings-seen";

/** «Зимние шины» / «Летние шины» целиком — в поиске круглый год (всесезонные не продвигаем, решение 03.12) */
export const isSeasonRoot = (f: Filter) => (f.season === "winter" || f.season === "summer") && !f.brand && !f.width && !f.diameter && f.studded === undefined;

/**
 * «Бренд + размер» и «шипы + размер» — часть страницы самого размера. Если это почти все её шины, для поиска это повтор:
 * Яндекс исключает такие страницы как малоценные. В поиск — только когда набор заметно уже (не больше 70 % шин размера).
 */
const MAX_SHARE = 0.7;
function repeatsSize(f: Filter, n: number): boolean {
  if (!f.width || (!f.brand && f.studded === undefined)) return false;
  return n > MAX_SHARE * applyFilter({ season: f.season, width: f.width, profile: f.profile, diameter: f.diameter }).length;
}

/** Идёт ли посадочная каталога в поиск. Одно правило для robots на странице, карты сайта и ссылок. */
export function landingIndexable(f: Filter): boolean {
  if (isSeasonRoot(f) || landingKept(f)) return true;
  const n = applyFilter(f).length;
  return n >= MIN_LANDING && !repeatsSize(f, n);
}

/**
 * Ссылка на посадочную: ведёт сразу на главную из страниц-копий; пустую не показываем (null);
 * страницу, которой нет в поиске, роботу обходить не просим (nofollow) — покупателю она полезна.
 */
export function landingLink(f: Filter): { href: string; rel?: "nofollow" } | null {
  if (!applyFilter(f).length && !isSeasonRoot(f)) return null;
  const c = canonicalFilter(f);
  return { href: canonicalPath(f), ...(landingIndexable(c) ? {} : { rel: "nofollow" as const }) };
}
