/**
 * Русские написания брендов и моделей шин. Так ищут (Вордстат, СПб, 23.12.2026, в мес.): «пирелли» 5,4 тыс.,
 * «гиславед» 2,1 тыс., «шины айкон» 1,25 тыс., «пирелли айс зеро» 576, «гиславед норд фрост» 244, «айкон автограф айс» 104.
 * Нужны на страницах брендов и моделей и в поиске по сайту. Чистые функции, без чтения каталога.
 */

/** slug бренда → русские написания, первое — основное (его показываем) */
export const RU_BRANDS: Record<string, string[]> = {
  ikon: ["Айкон", "Икон"], gislaved: ["Гиславед"], pirelli: ["Пирелли"], cordiant: ["Кордиант"], viatti: ["Виатти"], kumho: ["Кумхо"],
  yokohama: ["Йокогама", "Йокохама", "Якохама", "Екохама"], hankook: ["Ханкук"], bridgestone: ["Бриджстоун"], goodyear: ["Гудиер"], nexen: ["Нексен"],
  tunga: ["Тунга"], formula: ["Формула"], triangle: ["Триангл"], nordman: ["Нордман"],
};

/** слово модели латиницей → русские написания, первое — основное */
const RU_WORDS: Record<string, string[]> = {
  autograph: ["Автограф"], character: ["Характер"], ice: ["Айс"], snow: ["Сноу"], zero: ["Зеро", "Зиро"], winter: ["Винтер"], scorpion: ["Скорпион"],
  friction: ["Фрикшн", "Фрикцион"], fr: ["ФР"], nord: ["Норд"], soft: ["Софт"], frost: ["Фрост"], spike: ["Спайк"], arctic: ["Арктик"],
  control: ["Контрол", "Контроль"], eco: ["Эко"], aqua: ["Аква"], ultra: ["Ультра"], verde: ["Верде"], cinturato: ["Чинтурато"], energy: ["Энерджи"],
  rosso: ["Россо"], geolandar: ["Геолендер", "Геолендар"], guard: ["Гуард", "Гард"], advan: ["Адван"], parada: ["Парада"], sport: ["Спорт"], premium: ["Премиум"],
  tyres: ["Тайерс", "Тайрес", "Тайрс", "Турес"],
};
/** Части названия, которые в речи не произносят: «W-Ice ZERO» → «Айс Зеро», «NORD FROST 200 ID» → «Норд Фрост 200» */
const SILENT = new Set(["w", "id", "p"]);

export const ruBrand = (slug: string): string | null => RU_BRANDS[slug]?.[0] ?? null;

/** «Pirelli» + «W-Ice ZERO FR 3» → «Пирелли Айс Зеро ФР 3». Есть незнакомое слово — null: не выдумываем, как его читают */
export function ruModelName(brandSlug: string, line: string): string | null {
  const brand = ruBrand(brandSlug);
  if (!brand) return null;
  const out: string[] = [];
  for (const w of line.replace(/([a-z])([A-Z])/g, "$1 $2").split(/[\s-]+/).filter(Boolean)) {
    const k = w.toLowerCase();
    if (SILENT.has(k)) continue;
    if (RU_WORDS[k]) out.push(RU_WORDS[k][0]);
    else if (/^[a-z]{0,2}\d+$/i.test(w)) out.push(w); // 9, 200, C4, LT4 — пишут как есть
    else return null;
  }
  return out.some((w) => /[а-я]/i.test(w)) ? [brand, ...out].join(" ") : null;
}

const norm = (w: string) => w.toLowerCase().replace(/ё/g, "е");
const TO_LATIN = new Map(Object.entries(RU_WORDS).flatMap(([en, ru]) => ru.map((r) => [norm(r), en] as const)));
/** Частые опечатки в запросах («гисловед» 81/мес, «icon autograph ice 9» 157/мес) */
const TYPO_BRANDS: [string, string][] = [["icon", "ikon"], ["пирели", "pirelli"], ["перелли", "pirelli"], ["pireli", "pirelli"], ["perelli", "pirelli"], ["гисловед", "gislaved"], ["гиславет", "gislaved"], ["gisloved", "gislaved"]];
const TO_BRAND = new Map<string, string>([...Object.entries(RU_BRANDS).flatMap(([slug, ru]) => ru.map((r) => [norm(r), slug] as [string, string])), ...TYPO_BRANDS]);

/** Слово запроса кириллицей → как в каталоге («зеро» → zero); незнакомое — без изменений */
export const latinWord = (w: string) => TO_LATIN.get(w) ?? w;
export const brandFromRu = (w: string): string | undefined => TO_BRAND.get(w);

/**
 * Прежние названия шин с завода во Всеволожске (Колёса.ру 24.08.2023, «За рулём» 20.10.2023):
 * Nokian Tyres → Ikon Tyres, Hakkapeliitta и Hakka → Autograph, Nordman → Character.
 */
const OLD_NAMES: { re: RegExp; was: string; now: string; line?: string }[] = [
  { re: /^(hak+a?pel+i+t+a|хак+апел+и+т+а|hakka|хакка)$/, was: "Hakkapeliitta", now: "Ikon Autograph", line: "autograph" },
  { re: /^(nordman|нордман)$/, was: "Nordman", now: "Ikon Character", line: "character" },
  { re: /^(nokian|нокиан|нокия)$/, was: "Nokian Tyres", now: "Ikon Tyres" },
];

/** Прежнее название в запросе (самое точное: «нокиан хакапелита» → Hakkapeliitta) */
export function oldName(tokens: string[]) {
  const hit = OLD_NAMES.find((o) => tokens.some((t) => o.re.test(t)));
  return hit ? { was: hit.was, now: hit.now, brand: "ikon", line: hit.line, rest: tokens.filter((t) => !OLD_NAMES.some((o) => o.re.test(t))) } : null;
}
