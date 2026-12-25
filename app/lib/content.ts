// Хранилище статей раздела «Советы» и настроек SEO-агента.
// Прототип: JSON-файлы app/content/*.json (как store.ts). На запуске — база.
//
// ВАЖНО: файл без "server-only" и без зависимостей, кроме fs/path и catalog.ts, —
// его по относительному пути импортирует SEO-агент (seo-agent/, Node + tsx).
// В браузерный бандл он не попадёт: импортируется только из серверных компонентов и server actions.
//
// Статья — это массив блоков, а не HTML/markdown: рендер только через React,
// без dangerouslySetInnerHTML, поэтому текст от агента не может внедрить разметку/скрипты (XSS).
import { promises as fs } from "fs";
import { randomBytes } from "crypto";
import path from "path";
import { brandsInStock, catalog, isLightTruck, isRunflat, isSuv, MIN_LANDING, SEASON_NAME, sizesList, applyFilter, filterPath, type Filter } from "./catalog";
import { modelPages } from "./models-seen";
import { CARS, CARS_PATH, MAKES, carPath, makePath } from "./cars";

export type ArticleStatus = "draft" | "checks_failed" | "approved" | "published" | "rejected";

export type Block =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "table"; caption: string; head: string[]; rows: string[][] }
  | { type: "faq"; items: { q: string; a: string }[] }
  | { type: "tip"; text: string };

export interface Check {
  name: string;
  ok: boolean;
  note: string;
}

export interface RelatedLink {
  href: string;
  label: string;
}

/** Рубрики: советы (гайды), вопросы-ответы (короткий ответ сверху — под быстрые ответы Алисы/Google), блог */
export type Section = "sovety" | "voprosy" | "blog";
export type Category = "shiny" | "diski" | "shinomontazh";

export const SECTIONS: Record<Section, { path: string; name: string; one: string }> = {
  sovety: { path: "/sovety/", name: "Советы", one: "Совет" },
  voprosy: { path: "/voprosy/", name: "Вопросы и ответы", one: "Вопрос" },
  blog: { path: "/blog/", name: "Блог", one: "Запись в блоге" },
};
export const CATEGORIES: Record<Category, string> = { shiny: "Шины", diski: "Диски", shinomontazh: "Шиномонтаж" };

export interface Source {
  title: string;
  /** ссылка на первоисточник (закон, ГОСТ, сайт производителя); можно без ссылки — тогда точное название документа */
  url?: string;
}

export interface Article {
  slug: string;
  /** нет — «Советы» (старые статьи) */
  section?: Section;
  category?: Category;
  /** короткий прямой ответ 1–3 предложения — первым абзацем, в разметку Answer */
  answer?: string;
  /** источники фактов: нормы, законы, данные производителей */
  sources?: Source[];
  /** подборка шин под статью «перейти к покупке»: фильтр каталога */
  shop?: Filter & { label: string };
  updatedAt?: string;
  title: string;
  description: string;
  h1: string;
  blocks: Block[];
  keywords: string[];
  relatedLinks: RelatedLink[];
  status: ArticleStatus;
  checks: Check[];
  author: "agent" | "human";
  createdAt: string;
  publishedAt: string | null;
  reviewNote: string;
}

export interface AgentSettings {
  autopublish: boolean;
  trialRequired: number;
  approvedCount: number;
}

export const STATUS_LABEL: Record<ArticleStatus, string> = {
  draft: "Черновик",
  checks_failed: "Не прошла проверки",
  approved: "Одобрена",
  published: "Опубликована",
  rejected: "Отклонена",
};

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const DEFAULT_SETTINGS: AgentSettings = { autopublish: false, trialRequired: 5, approvedCount: 0 };

/** Папка данных. В Next cwd = app/ → app/content; агент задаёт SHINTEKA_CONTENT_DIR (путь до app/content). */
export function contentDir(): string {
  const env = process.env.SHINTEKA_CONTENT_DIR;
  return env ? path.resolve(/*turbopackIgnore: true*/ env) : path.join(process.cwd(), "content");
}

// Путь собираем статически (process.cwd() + "content" + имя), чтобы сборщик не трассировал весь проект
function fileOf(name: string): string {
  const env = process.env.SHINTEKA_CONTENT_DIR;
  return env ? path.join(/*turbopackIgnore: true*/ env, name) : path.join(process.cwd(), "content", name);
}

async function read<T>(name: string, seed: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(fileOf(name), "utf8")) as T;
  } catch {
    return seed;
  }
}

let chain: Promise<unknown> = Promise.resolve();
async function write<T>(name: string, data: T) {
  // последовательная запись через временный файл — два запроса не затрут друг друга
  const job = chain.then(async () => {
    const file = fileOf(name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`; // уникально для параллельных процессов
    await fs.writeFile(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
    await fs.rename(tmp, file);
  });
  chain = job.catch(() => undefined);
  await job;
}

/* ---------- статьи ---------- */

export const listArticles = () => read<Article[]>("articles.json", []);

export const sectionOf = (a: Pick<Article, "section">): Section => a.section ?? "sovety";
export const articlePath = (a: Pick<Article, "section" | "slug">) => `${SECTIONS[sectionOf(a)].path}${a.slug}/`;

/**
 * «Ещё по теме»: следующие материалы той же категории по кругу. Не «самые новые» — иначе старые статьи
 * оставались бы с одной входящей ссылкой, а так на каждую ведут столько же, сколько с неё.
 */
export function moreArticles(a: Article, published: Article[], n = 4): Article[] {
  const same = published.filter((x) => (a.category ? x.category === a.category : sectionOf(x) === sectionOf(a)));
  const pool = same.length > n ? same : published.filter((x) => sectionOf(x) === sectionOf(a));
  const ring = [...pool].sort((x, y) => x.slug.localeCompare(y.slug));
  const i = ring.findIndex((x) => x.slug === a.slug);
  const own = new Set([articlePath(a), ...a.relatedLinks.map((l) => l.href)]);
  return [...ring.slice(i + 1), ...ring.slice(0, Math.max(0, i))].filter((x) => !own.has(articlePath(x))).slice(0, n);
}

export async function listPublished(section?: Section): Promise<Article[]> {
  return (await listArticles())
    .filter((a) => a.status === "published" && (!section || sectionOf(a) === section))
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
}

export async function getArticle(slug: string): Promise<Article | undefined> {
  return (await listArticles()).find((a) => a.slug === slug);
}

/** Создать или заменить статью по slug */
export async function upsertArticle(a: Article): Promise<Article> {
  if (!SLUG_RE.test(a.slug)) throw new Error(`Некорректный slug: ${a.slug}`);
  const list = await listArticles();
  const i = list.findIndex((x) => x.slug === a.slug);
  if (i >= 0) list[i] = a;
  else list.push(a);
  await write("articles.json", list);
  return a;
}

export async function setStatus(slug: string, status: ArticleStatus, reviewNote?: string): Promise<Article> {
  const a = await getArticle(slug);
  if (!a) throw new Error(`Статья не найдена: ${slug}`);
  a.status = status;
  if (status === "published") a.publishedAt ??= new Date().toISOString();
  if (status !== "published" && status !== "approved") a.publishedAt = null;
  if (reviewNote !== undefined) a.reviewNote = reviewNote;
  return upsertArticle(a);
}

/**
 * Одобрение человеком = публикация. Испытательный период считает только материалы агента:
 * approvedCount растёт, когда человек одобрил статью author="agent" (повторное одобрение не считается).
 */
export async function approveArticle(slug: string, reviewNote = ""): Promise<Article> {
  const before = await getArticle(slug);
  if (!before) throw new Error(`Статья не найдена: ${slug}`);
  const firstApproval = before.status !== "published" && before.status !== "approved";
  const a = await setStatus(slug, "published", reviewNote);
  if (a.author === "agent" && firstApproval) {
    const s = await getSettings();
    await saveSettings({ ...s, approvedCount: s.approvedCount + 1 });
  }
  return a;
}

/* ---------- настройки агента ---------- */

export const getSettings = async (): Promise<AgentSettings> => ({ ...DEFAULT_SETTINGS, ...(await read<Partial<AgentSettings>>("agent-settings.json", {})) });
export const saveSettings = (s: AgentSettings) => write("agent-settings.json", s);

/** Испытательный период пройден? (можно включать автопубликацию) */
export const trialPassed = (s: AgentSettings) => s.approvedCount >= s.trialRequired;

/** Агенту можно публиковать сам: автопубликация включена И испытательный период пройден */
export async function canAutopublish(): Promise<boolean> {
  const s = await getSettings();
  return s.autopublish && trialPassed(s);
}

export async function setAutopublish(on: boolean): Promise<AgentSettings> {
  const s = await getSettings();
  if (on && !trialPassed(s)) throw new Error(`Испытательный период: одобрено ${s.approvedCount} из ${s.trialRequired}`);
  const next = { ...s, autopublish: on };
  await saveSettings(next);
  return next;
}

/* ---------- приём материала от SEO-агента ---------- */

export type AgentDraft = Pick<Article, "slug" | "title" | "description" | "h1" | "blocks" | "keywords" | "relatedLinks"> &
  Partial<Pick<Article, "section" | "category" | "answer" | "sources" | "shop">>;

/**
 * Единственная точка входа для агента. Статус решает сайт, а не агент:
 * не прошли проверки → checks_failed; прошли и автопубликация разрешена → published; иначе → draft.
 * Если slug занят — добавляем суффикс -2, -3…
 */
export async function ingestFromAgent(draft: AgentDraft, checks: Check[]): Promise<Article> {
  const allOk = checks.length > 0 && checks.every((c) => c.ok);
  const auto = allOk && (await canAutopublish());
  // свой черновик или непрошедший материал с тем же адресом — заменяем (повторная проверка после правки), а не плодим «-2»
  const taken = new Set((await listArticles()).filter((a) => !(a.slug === draft.slug && a.author === "agent" && a.status !== "published")).map((a) => a.slug));
  let slug = draft.slug;
  for (let n = 2; taken.has(slug); n++) slug = `${draft.slug}-${n}`;
  const now = new Date().toISOString();
  return upsertArticle({
    ...draft,
    slug,
    status: !allOk ? "checks_failed" : auto ? "published" : "draft",
    checks,
    author: "agent",
    createdAt: now,
    publishedAt: auto ? now : null,
    reviewNote: auto ? "Опубликовано автоматически: все проверки пройдены" : "",
  });
}

/* ---------- существующие страницы сайта (для перелинковки и проверки ссылок) ---------- */

/** Точки шиномонтажа — как в seed store.ts. Новые точки из админки сюда добавить вручную (или перенести в общий модуль). */
export const POINTS = [
  { slug: "yunona", name: "Юнона" },
  { slug: "rustaveli", name: "Руставели" },
  { slug: "yanino", name: "Янино" },
];

/** Активные точки из хранилища админки (app/data/points.json); нет файла — сид POINTS.
 *  Читаем файл напрямую: модуль используется и вне Next (seo-agent), где store.ts ("server-only") недоступен. */
async function activePoints(): Promise<{ slug: string; name: string }[]> {
  try {
    const { readFile } = await import("fs/promises");
    const { resolve } = await import("path");
    const list = JSON.parse(await readFile(resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data", "points.json"), "utf8")) as { slug: string; name: string; active: boolean }[];
    return list.filter((p) => p.active);
  } catch {
    return POINTS;
  }
}

/** Все индексируемые пути сайта, на которые статья может ссылаться. Посадочные — только при ≥ MIN_LANDING товарах. */
export async function sitePaths(): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  const add = (href: string, label: string) => m.set(href, label);
  const landing = (f: Filter, label: string) => {
    if (applyFilter(f).length >= MIN_LANDING) add(filterPath(f), label);
  };
  add("/shiny/", "Каталог шин");
  for (const [season, n] of Object.entries(SEASON_NAME) as [Filter["season"] & string, (typeof SEASON_NAME)["winter"]][]) {
    // главные сезонные страницы существуют и индексируются круглый год (всесезонные — по общему порогу)
    if (season === "allseason") landing({ season }, `${n.many} шины`);
    else add(filterPath({ season }), `${n.many} шины`);
    for (const s of sizesList()) landing({ season, width: s.width, profile: s.profile, diameter: s.diameter }, `${n.many} шины ${s.width}/${s.profile} R${s.diameter}`);
  }
  landing({ season: "winter", studded: true }, "Зимние шипованные шины");
  landing({ season: "winter", studded: false }, "Зимние нешипованные шины (липучка)");
  for (const s of sizesList()) landing({ width: s.width, profile: s.profile, diameter: s.diameter }, `Шины ${s.width}/${s.profile} R${s.diameter}`);
  for (const d of Array.from(new Set(sizesList().map((s) => s.diameter)))) landing({ diameter: d }, `Шины R${d}`);
  for (const b of brandsInStock()) landing({ brand: b.slug }, `Шины ${b.name}`);
  // особые посадочные — по признакам фида TS, при ≥ MIN_LANDING товарах
  if (catalog().filter(isSuv).length >= MIN_LANDING) add("/shiny/dlya-krossoverov/", "Шины для кроссоверов и внедорожников");
  if (catalog().filter(isLightTruck).length >= MIN_LANDING) add("/shiny/legkogruzovye/", "Лёгкогрузовые шины C");
  if (catalog().filter(isRunflat).length >= MIN_LANDING) add("/shiny/runflat/", "Шины RunFlat в наличии");
  add(CARS_PATH, "Шины по марке авто");
  for (const c of CARS) add(carPath(c), `Шины на ${c.acc}: размеры и цены`);
  for (const x of MAKES) add(makePath(x), `Шины на ${x.acc}: размеры и цены`);
  for (const p of modelPages()) add(p.path, `Шины ${p.name}`);
  add("/shinomontazh/", "Шиномонтаж: цены и адреса");
  for (const p of await activePoints()) add(`/shinomontazh/${p.slug}/`, `Шиномонтаж — ${p.name}`);
  add("/tochki/", "Точки на карте");
  add("/shinomontazh/ceny/", "Цены на шиномонтаж");
  add("/shinomontazh/remont-shin/", "Ремонт шин и проколов: цены");
  add("/shinomontazh/remont-diskov/", "Ремонт и правка дисков: цены");
  add("/garantiya/", "Гарантия и возврат");
  add("/brendy/", "Бренды шин");
  add("/sovety/kalkulyator-shin/", "Шинный калькулятор");
  for (const s of Object.values(SECTIONS)) add(s.path, s.name);
  for (const a of await listPublished()) add(articlePath(a), a.h1);
  return m;
}

/* ---------- текст статьи (для проверок длины/уникальности) ---------- */

export function blocksText(blocks: Block[]): string {
  return blocks
    .map((b) =>
      b.type === "ul" || b.type === "ol" ? b.items.join("\n")
      : b.type === "faq" ? b.items.map((i) => `${i.q}\n${i.a}`).join("\n")
      : b.type === "table" ? [b.caption, b.head.join(" "), ...b.rows.map((r) => r.join(" "))].join("\n")
      : b.text)
    .join("\n");
}
