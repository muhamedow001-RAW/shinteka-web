import { allBrands, applyFilter, sizeLabel, type Filter } from "@/lib/catalog";
import { seasonFromQuery } from "@/lib/season";
import { parseBrand, parseSize, words } from "./poisk/parse";

/**
 * Главная под запрос посетителя (владелец 07.12: «искали зимние — заголовок про зиму, летние — про лето»).
 * Сигнал есть только у переходов с рекламы и своих ссылок: ?season=, utm_term (Директ подставляет ключевую фразу {keyword}),
 * utm_campaign. Органика Яндекса и Google запрос не передаёт — она приходит сразу на посадочные каталога
 * (/shiny/zimnie/205-55-r16/ и т. п.), а главная без сигнала показывает общий заголовок.
 */
export interface HomeIntent {
  season?: "winter" | "summer";
  studded?: boolean;
  size?: Pick<Filter, "width" | "profile" | "diameter">;
  brand?: { slug: string; name: string };
}

const one = (q: Record<string, string | string[] | undefined>, k: string) => {
  const v = q[k];
  const s = (Array.isArray(v) ? v[0] : v) ?? "";
  try {
    return decodeURIComponent(s).slice(0, 120);
  } catch {
    return s.slice(0, 120);
  }
};

export function homeIntent(q: Record<string, string | string[] | undefined>): HomeIntent | null {
  const term = `${one(q, "utm_term")} ${one(q, "q")}`.trim();
  const s = seasonFromQuery(q);
  const w = words(term);
  const out: HomeIntent = {};
  if (s === "winter" || s === "summer") out.season = s;
  if (/нешип|липуч/.test(w)) out.studded = false;
  else if (/шип/.test(w)) out.studded = true;
  if (out.studded !== undefined) out.season = "winter";
  const size = term ? parseSize(term) : null;
  if (size) out.size = size;
  const slug = term ? parseBrand(term) : undefined;
  const b = slug ? allBrands().find((x) => x.slug === slug) : undefined;
  if (b) out.brand = { slug: b.slug, name: b.name };
  return Object.keys(out).length ? out : null;
}

/** Фильтр каталога под запрос; пустую выдачу ослабляем (сначала бренд, потом шипы) — подборка не должна быть пустой */
export function intentFilter(i: HomeIntent): Filter {
  const f: Filter = { ...i.size };
  if (i.season) f.season = i.season;
  if (i.studded !== undefined) f.studded = i.studded;
  if (i.brand) f.brand = i.brand.slug;
  if (applyFilter(f).length) return f;
  const noBrand = { ...f, brand: undefined };
  if (applyFilter(noBrand).length) return noBrand;
  return { ...noBrand, studded: undefined };
}

/** Заголовок первого экрана под запрос: «Зимние шипованные шины 205/55 R16 в Санкт-Петербурге — с монтажом в день покупки» */
export function intentTitle(i: HomeIntent): string {
  const kind = i.studded === true ? "шипованные" : i.studded === false ? "нешипованные" : "";
  const season = i.season === "winter" ? "зимние" : i.season === "summer" ? "летние" : "";
  const phrase = [season, kind, "шины"].filter(Boolean).join(" ");
  const lead = phrase[0].toUpperCase() + phrase.slice(1);
  const brand = i.brand ? ` ${i.brand.name}` : "";
  const size = i.size?.width ? ` ${sizeLabel(i.size as Required<typeof i.size>)}` : i.size?.diameter ? ` R${i.size.diameter}` : "";
  return `${lead}${brand}${size} в Санкт-Петербурге — с монтажом в день покупки`;
}
