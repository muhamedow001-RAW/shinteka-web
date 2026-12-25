/**
 * Сезонная главная (владелец 03.12: акцент на зиму хорош только в сезон покупки зимних шин).
 * Сезон выбирается: 1) из запроса (реклама: ?season=letnie / utm_term со словом «летние»),
 * 2) из настройки в админке «Главная» (авто / зима / лето / без сезона), 3) в режиме «авто» — по дате.
 */
import type { Season, Tire } from "./types";

export type SeasonMode = "auto" | "winter" | "summer" | "neutral";
export type HomeSeason = "winter" | "summer" | "neutral";
export const SEASON_MODES: Record<SeasonMode, string> = {
  auto: "Авто — заголовок общий, подборки по дате (сентябрь–февраль зима, март–август лето); с рекламы — под запрос",
  winter: "Зима",
  summer: "Лето",
  neutral: "Без сезона",
};
export const isSeasonMode = (v: unknown): v is SeasonMode => typeof v === "string" && v in SEASON_MODES;

/** Сезон покупки в СПб: зимние берут с сентября, летние — с марта */
export function seasonByDate(d: Date): Exclude<HomeSeason, "neutral"> {
  const m = new Date(d.getTime() + 3 * 3600e3).getUTCMonth() + 1; // по Москве, а не по часам сервера
  return m >= 3 && m <= 8 ? "summer" : "winter";
}

/** Порядок в списках: шины сезона покупки, всесезонные, потом другой сезон. Одно правило для каталога, посадочных и таблиц цен */
export const seasonRank = (s: Season, now = new Date()): number => (s === "allseason" ? 1 : s === seasonByDate(now) ? 0 : 2);

/** Сезон, который предлагаем по умолчанию: по дате, но если таких шин сейчас нет, а другие есть, — тот, что есть */
export function offerSeason(list: Pick<Tire, "season">[], now = new Date()): Exclude<HomeSeason, "neutral"> {
  const s = seasonByDate(now), other = s === "winter" ? "summer" : "winter";
  return !list.some((t) => t.season === s) && list.some((t) => t.season === other) ? other : s;
}

/** Сезон из запроса посетителя: явный ?season= или слова в utm_term/utm_campaign */
export function seasonFromQuery(q: Record<string, string | string[] | undefined>): HomeSeason | null {
  const one = (k: string) => {
    const v = q[k];
    return (Array.isArray(v) ? v[0] : v ?? "").toLowerCase();
  };
  const s = one("season");
  if (s === "zimnie" || s === "winter") return "winter";
  if (s === "letnie" || s === "summer") return "summer";
  if (s === "vse" || s === "all") return "neutral";
  let utm = `${one("utm_term")} ${one("utm_campaign")}`;
  try { utm = decodeURIComponent(utm); } catch {}
  if (/зимн|zimn|winter/.test(utm)) return "winter";
  if (/летн|letn|summer/.test(utm)) return "summer";
  return null;
}

/** list — каталог: в «авто» не предлагаем сезон, шин которого сейчас нет (1 марта летние могут ещё не приехать) */
export function homeSeason(mode: SeasonMode, now: Date, q: Record<string, string | string[] | undefined> = {}, list: Pick<Tire, "season">[] = []): HomeSeason {
  return seasonFromQuery(q) ?? (mode === "auto" ? offerSeason(list, now) : mode);
}

/**
 * Сезон заголовка первого экрана. Владелец 07.12: «не торгуем только зимними» — в «авто» без сигнала из запроса
 * заголовок общий (как у лидеров выдачи СПб), а сезон — только в подборках ниже. Явный режим в админке — как выбран.
 */
export function heroSeason(mode: SeasonMode, q: Record<string, string | string[] | undefined> = {}): HomeSeason {
  return seasonFromQuery(q) ?? (mode === "auto" ? "neutral" : mode);
}

export interface SeasonContent {
  /** фильтр сезона для подборок; undefined — все сезоны */
  season?: Season;
  /** slug сезона в URL каталога: zimnie / letnie / "" */
  slug: string;
  heroTitle: string;
  hitsTitle: string;
  hitsLink: { label: string; href: string };
  sizesTitle: string;
  sizesDiamTitle: string;
  /** подпись чипа диаметра: «Зимние R16» */
  diamLabel: string;
  advice: { text: string; link: { label: string; href: string } };
}

export const SEASON_CONTENT: Record<HomeSeason, SeasonContent> = {
  winter: {
    season: "winter", slug: "zimnie",
    heroTitle: "Зимние шины в Санкт-Петербурге — с монтажом в день покупки",
    hitsTitle: "Зимние шины в наличии", hitsLink: { label: "Все зимние шины →", href: "/shiny/zimnie/" },
    sizesTitle: "Популярные размеры зимних шин", sizesDiamTitle: "Зимние шины по диаметру", diamLabel: "Зимние",
    advice: {
      text: "В Петербурге зимой чаще каша и гололёд, чем глубокий снег. Для города подойдут и шипы, и «липучка»; если часто ездите за город или в Ленобласть — берите шипы.",
      link: { label: "Как выбрать зимние шины →", href: "/sovety/kak-vybrat-zimnie-shiny/" },
    },
  },
  summer: {
    season: "summer", slug: "letnie",
    heroTitle: "Летние шины в Санкт-Петербурге — с монтажом в день покупки",
    hitsTitle: "Летние шины в наличии", hitsLink: { label: "Все летние шины →", href: "/shiny/letnie/" },
    sizesTitle: "Популярные размеры летних шин", sizesDiamTitle: "Летние шины по диаметру", diamLabel: "Летние",
    advice: {
      text: "Шипованные шины по закону нельзя ставить в июне, июле и августе. Переобувайтесь на летние, когда среднесуточная температура держится выше +5–7 °C: зимняя резина в тепле изнашивается быстрее и хуже тормозит.",
      link: { label: "Когда переобуваться →", href: "/voprosy/kogda-menyat-zimnie-na-letnie/" },
    },
  },
  neutral: {
    slug: "",
    heroTitle: "Зимние и летние шины в Санкт-Петербурге — с монтажом в день покупки",
    hitsTitle: "Шины в наличии", hitsLink: { label: "Весь каталог →", href: "/shiny/" },
    sizesTitle: "Популярные размеры шин", sizesDiamTitle: "Шины по диаметру", diamLabel: "Шины",
    advice: {
      text: "Размер шины написан на боковине, например 205/55 R16. Другой размер можно ставить, только если он есть в документах на машину. Чем он отличается от вашего, покажет шинный калькулятор.",
      link: { label: "Шинный калькулятор →", href: "/sovety/kalkulyator-shin/" },
    },
  },
};

/** Старые сезонные тексты из админки (до 03.12) — считаем «по сезону», а не своими */
export const LEGACY_WINTER = new Set([
  "Зимние шины в Санкт-Петербурге — с монтажом в день покупки",
  "Зимние шины в наличии", "Все зимние шины →", "Популярные размеры зимних шин", "Зимние шины по диаметру",
  "Как выбрать зимние шины →",
  "В Петербурге зимой чаще каша и гололёд, чем глубокий снег. Для города подойдут и шипы, и «липучка»; если часто ездите за город или в Ленобласть — берите шипы.",
]);
