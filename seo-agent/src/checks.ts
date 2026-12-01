// Автопроверки статьи — в коде, без LLM. Статья публикуется сама, только если ВСЕ проверки ok.
import { BRANDS, SIZES_LIST, SLUG_RE, blocksText, type AgentDraft, type Article, type Check } from "./site.ts";

export const LIMITS = {
  minChars: 4000,
  maxChars: 12000,
  titleMax: 70,
  descMin: 120,
  descMax: 160,
  minH2: 2,
  minFaq: 3,
  minLinks: 2,
  /** доля общих 5-словных шинглов (Жаккар), выше — «не уникально» */
  maxSimilarity: 0.15,
};

/** Запрещённые обещания и «выдумки» — их нельзя доказать, Яндекс и ФАС их не любят */
const FORBIDDEN: [RegExp, string][] = [
  [/лучш\p{L}*\s+(в\s+)?(город|петербург|спб|росси)/iu, "«лучшие в городе»"],
  [/гарант\p{L}*\s+100/iu, "«гарантия 100%»"],
  [/(№|номер)\s*1\b|первы\p{L}+\s+(в|по)\s+(город|петербург|спб|росси)/iu, "«№1»"],
  [/сам\p{L}*\s+(низк|дешёв|дешев)\p{L}*\s+цен/iu, "«самые низкие цены»"],
  [/\d+([.,]\d+)?\s?%/u, "проценты (выдуманная статистика)"],
  [/рейтинг\p{L}*|по\s+данным\s+(исследован|опрос|статистик)|тест\p{L}*\s+(показал|доказал)|эксперт\p{L}*\s+(доказал|признал)|наград\p{L}*|побед\p{L}*\s+в\s+тест/iu, "рейтинги/тесты/награды без источника"],
  [/навсегда|вечн\p{L}+|никогда\s+не\s+(сломает|износ|прокол)/iu, "абсолютные обещания"],
  // не подтверждены владельцем (аудит 30.11, docs/texts-audit.md) — пока владелец не подтвердит
  [/без\s+доплат|ниппел\p{L}*\s+(и\s+\p{L}+\s+)?(включ|входят)|балансировк\p{L}*\s+(и\s+\p{L}+\s+)?(включ|входит)|включ\p{L}*\s+(в\s+цену\s+)?балансировк/iu, "«балансировка/ниппели включены, без доплат» — не подтверждено"],
  [/до\s+оплаты/iu, "«год производства до оплаты» — не подтверждено"],
  [/без\s+(живой\s+)?очеред|время\s+(записи\s+)?держим|за\s+\d+\s*(–|-|до)?\s*\d*\s*минут/iu, "сроки и «без очереди» — не подтверждено"],
  // онлайн-записи нет (владелец 01.12): клиент приезжает в часы работы
  [/запис\p{L}*\s+(\p{L}+\s+){0,3}онлайн|онлайн[-\s]запис|запиш\p{L}+|выберите\s+(удобн\p{L}+\s+)?врем/iu, "онлайн-запись — её нет"],
];

/** Конкуренты — не упоминаем (research.md + крупные сети СПб) */
const COMPETITORS = [
  /колёса\s+даром|колеса\s+даром|kolesa-darom/iu,
  /шинсервис|shinservice/iu,
  /пит[-\s]?стоп|pit[-\s]?stop/iu,
  /вианор|vianor/iu,
  /4\s?точки|4tochki/iu,
  /шина\s?онлайн|shina-online|шинторг/iu,
  /exist\.ru|автодок|autodoc|drom\.ru|авито|avito|ozon|озон|wildberries|вайлдберриз|яндекс\s?маркет/iu,
  /колесо\.ру|koleso\.ru|tyreplus|euromaster|точка\s+шин/iu,
];

/** Известные шинные бренды: упоминать можно только те, что есть в каталоге (иначе — обещаем то, чего не продаём) */
const KNOWN_BRANDS = [
  "Michelin", "Nokian", "Ikon", "Continental", "Bridgestone", "Pirelli", "Goodyear", "Dunlop", "Toyo", "Nexen", "Kama", "Кама",
  "Gislaved", "Nordman", "Formula", "Triangle", "Sailun", "Hankook", "Kumho", "Yokohama", "Cordiant", "Viatti", "Tunga", "Matador",
  "BFGoodrich", "Falken", "Maxxis", "Laufenn", "Kleber", "Белшина", "Belshina", "Contyre", "Amtel", "Torero", "Attar", "Headway",
];

const words = (s: string) => s.toLowerCase().replace(/ё/g, "е").match(/[\p{L}\p{N}]+/gu) ?? [];

export function shingles(text: string, k = 5): Set<string> {
  const w = words(text);
  const out = new Set<string>();
  for (let i = 0; i + k <= w.length; i++) out.add(w.slice(i, i + k).join(" "));
  return out;
}

export function similarity(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

/** Грубый стемминг: корень слова для поиска ключа в заголовке (зимние/зимних, шины/шин) */
const stem = (w: string) => w.slice(0, Math.max(3, Math.min(6, w.length - 2)));
const STOP = new Set(["в", "на", "и", "или", "для", "по", "с", "как", "что", "спб", "петербург", "санкт", "купить"]);

export function keyInText(keyword: string, text: string): boolean {
  const t = words(text).join(" ");
  const ks = words(keyword).filter((w) => !STOP.has(w));
  return ks.length > 0 && ks.every((w) => t.includes(stem(w)));
}

const c = (name: string, ok: boolean, note: string): Check => ({ name, ok, note });

export interface CheckContext {
  /** другие статьи (для уникальности) — без самой проверяемой */
  others: Article[];
  /** существующие пути сайта */
  paths: Map<string, string>;
  /** главный ключ темы */
  keyword: string;
}

export function runChecks(a: AgentDraft, ctx: CheckContext): Check[] {
  const body = blocksText(a.blocks);
  const all = [a.title, a.description, a.h1, body, ...a.relatedLinks.map((l) => l.label)].join("\n");
  const len = body.replace(/\s+/g, " ").trim().length;
  const out: Check[] = [];

  out.push(c("Slug", SLUG_RE.test(a.slug) && a.slug.length <= 80, a.slug));
  out.push(c(`Длина текста ${LIMITS.minChars}–${LIMITS.maxChars} знаков`, len >= LIMITS.minChars && len <= LIMITS.maxChars, `${len} знаков`));

  const mine = shingles(body);
  let worst = 0;
  let worstSlug = "";
  for (const o of ctx.others) {
    const s = similarity(mine, shingles(blocksText(o.blocks)));
    if (s > worst) [worst, worstSlug] = [s, o.slug];
  }
  out.push(c("Уникальность против своих статей", worst <= LIMITS.maxSimilarity, worstSlug ? `максимум ${(worst * 100).toFixed(1)} из 100 совпадений с «${worstSlug}» (порог ${LIMITS.maxSimilarity * 100})` : "сравнивать не с чем"));

  const bad = FORBIDDEN.filter(([re]) => re.test(all)).map(([, n]) => n);
  out.push(c("Без запрещённых обещаний и выдумок", bad.length === 0, bad.length ? `найдено: ${bad.join(", ")}` : "чисто"));

  const comp = COMPETITORS.filter((re) => re.test(all)).map((re) => all.match(re)?.[0]);
  out.push(c("Без упоминания конкурентов", comp.length === 0, comp.length ? `найдено: ${comp.join(", ")}` : "чисто"));

  const catalogBrands = new Set(BRANDS.map((b) => b.name.toLowerCase()));
  const foreignBrands = KNOWN_BRANDS.filter((b) => new RegExp(`(^|[^\\p{L}])${b}([^\\p{L}]|$)`, "iu").test(all) && !catalogBrands.has(b.toLowerCase()));
  const sizeRe = /(\d{3})\s?\/\s?(\d{2})\s?R\s?(\d{2})/giu;
  const unknownSizes = Array.from(all.matchAll(sizeRe))
    .filter((m) => !SIZES_LIST.some((s) => s.width === +m[1] && s.profile === +m[2] && s.diameter === +m[3]))
    .map((m) => m[0]);
  out.push(c("Факты по каталогу (бренды и размеры есть у нас)", !foreignBrands.length && !unknownSizes.length,
    [foreignBrands.length ? `бренды не из каталога: ${foreignBrands.join(", ")}` : "", unknownSizes.length ? `размеры не из каталога: ${[...new Set(unknownSizes)].join(", ")}` : ""].filter(Boolean).join("; ") || "ок"));

  const deadLinks = a.relatedLinks.filter((l) => !ctx.paths.has(l.href)).map((l) => l.href);
  out.push(c(`Ссылки живые (не меньше ${LIMITS.minLinks})`, deadLinks.length === 0 && a.relatedLinks.length >= LIMITS.minLinks,
    deadLinks.length ? `нет таких страниц: ${deadLinks.join(", ")}` : `${a.relatedLinks.length} ссылок`));

  out.push(c(`Title ≤ ${LIMITS.titleMax}`, a.title.length > 0 && a.title.length <= LIMITS.titleMax, `${a.title.length} знаков`));
  out.push(c(`Description ${LIMITS.descMin}–${LIMITS.descMax}`, a.description.length >= LIMITS.descMin && a.description.length <= LIMITS.descMax, `${a.description.length} знаков`));

  const h2 = a.blocks.filter((b) => b.type === "h2").length;
  out.push(c(`Есть H2 (не меньше ${LIMITS.minH2})`, h2 >= LIMITS.minH2, `${h2} шт`));
  const faq = a.blocks.reduce((n, b) => n + (b.type === "faq" ? b.items.length : 0), 0);
  out.push(c(`Есть FAQ (не меньше ${LIMITS.minFaq} вопросов)`, faq >= LIMITS.minFaq, `${faq} вопросов`));

  out.push(c("Ключ в H1 и title", keyInText(ctx.keyword, a.h1) && keyInText(ctx.keyword, a.title), `ключ «${ctx.keyword}»`));

  const html = /<\/?[a-z][^>]*>|&[a-z]+;|\*\*|^#{1,6}\s|\]\(|```/imu.test(all);
  out.push(c("Нет HTML и markdown", !html, html ? "найдены теги/разметка" : "чисто"));

  return out;
}

export const allOk = (checks: Check[]) => checks.every((x) => x.ok);
