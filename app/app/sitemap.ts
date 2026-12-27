import { SEED_BRANDS, canonicalBrandSlug } from "@/lib/brands-seed";
import type { MetadataRoute } from "next";
import { B2B_PAGES } from "@/lib/b2b";
import { allBrands, brandsInStock, catalog, isLightTruck, isRunflat, isSuv, MIN_LANDING, SEASON_NAME, sizesList, applyFilter, canonicalPath, filterPath, type Filter } from "@/lib/catalog";
import { getActivePoints } from "@/lib/store";
import { CARS, CARS_PATH, MAKES, carPath, makePath } from "@/lib/cars";
import { keptLandings } from "@/lib/landings-seen";
import { landingIndexable } from "@/lib/landing-link";
import { stampLastmod } from "@/lib/lastmod";
import { modelPages } from "@/lib/models-seen";
import { brandModels, modelDiameters, modelDiamIndexable, modelDiamPath } from "@/lib/models";
import { SITE } from "@/lib/site";
import { SECTIONS, articlePath } from "@/lib/content";
import { listPublished } from "@/lib/texts/articles";
import type { Season } from "@/lib/types";

// Несколько файлов: /sitemap/pages.xml, /sitemap/landings.xml, /sitemap/tires.xml (их перечисляет robots.txt)
export const SITEMAP_IDS = ["pages", "landings", "tires"] as const;
type Id = (typeof SITEMAP_IDS)[number];

// Каталог TS обновляется фоновым обменом каждые 15 мин, а revalidatePath из фонового цикла не работает (вне запроса).
// Страницы /shiny/ динамические, поэтому и карта сайта строится на каждый запрос — иначе до часа в ней оставались
// посадочные, которые уже стали noindex (меньше MIN_LANDING товаров), и не было свежих статей. Расчёт дешёвый, роботы
// запрашивают карту редко.
export const dynamic = "force-dynamic";

export function generateSitemaps() {
  return SITEMAP_IDS.map((id) => ({ id }));
}

const abs = (path: string) => `${SITE.url}${path}`;

/** Инфо-страницы: точка расширения для раздела «Советы» */
async function articles(): Promise<MetadataRoute.Sitemap> {
  const list = await listPublished();
  return [
    ...Object.values(SECTIONS).filter((s) => s.path !== "/sovety/").map((s) => ({ url: abs(s.path), changeFrequency: "weekly" as const, priority: 0.5 })),
    { url: abs("/redakciya/"), changeFrequency: "monthly" as const, priority: 0.3 },
    { url: abs("/partneram/"), changeFrequency: "monthly" as const, priority: 0.7 },
    ...B2B_PAGES.map((p) => ({ url: abs(p.href), changeFrequency: "monthly" as const, priority: 0.6 })),
    ...list.map((a) => ({ url: abs(articlePath(a)), lastModified: a.updatedAt ?? a.publishedAt ?? a.createdAt, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}

async function pages(): Promise<MetadataRoute.Sitemap> {
  const points = await getActivePoints();
  const lm = stampLastmod(landingPaths());
  const at = (p: string) => (lm[p] ? { lastModified: lm[p].at } : {});
  const info = ["/dostavka/", "/garantiya/", "/kontakty/", "/o-nas/"];
  return [
    { url: abs("/"), changeFrequency: "daily", priority: 1 },
    { url: abs("/shinomontazh/"), changeFrequency: "weekly", priority: 0.8 },
    { url: abs("/shinomontazh/ceny/"), changeFrequency: "monthly", priority: 0.7 },
    { url: abs("/shinomontazh/remont-shin/"), changeFrequency: "monthly", priority: 0.7 },
    { url: abs("/shinomontazh/remont-diskov/"), changeFrequency: "monthly", priority: 0.7 },
    { url: abs("/shiny-s-ustanovkoy/"), changeFrequency: "weekly", priority: 0.8 },
    ...(catalog().filter(isSuv).length >= MIN_LANDING ? [{ url: abs("/shiny/dlya-krossoverov/"), changeFrequency: "daily" as const, priority: 0.8 }] : []),
    ...(catalog().filter(isLightTruck).length >= MIN_LANDING ? [{ url: abs("/shiny/legkogruzovye/"), changeFrequency: "daily" as const, priority: 0.8 }] : []),
    ...(catalog().filter(isRunflat).length >= MIN_LANDING ? [{ url: abs("/shiny/runflat/"), changeFrequency: "daily" as const, priority: 0.7 }] : []),
    { url: abs(CARS_PATH), changeFrequency: "weekly", priority: 0.8 },
    ...MAKES.map((m) => ({ url: abs(makePath(m)), ...at(makePath(m)), changeFrequency: "daily" as const, priority: 0.8 })),
    ...CARS.map((c) => ({ url: abs(carPath(c)), ...at(carPath(c)), changeFrequency: "daily" as const, priority: 0.8 })),
    ...points.map((p) => ({ url: abs(`/shinomontazh/${p.slug}/`), changeFrequency: "weekly" as const, priority: 0.7 })),
    { url: abs("/tochki/"), changeFrequency: "weekly", priority: 0.6 },
    { url: abs("/brendy/"), changeFrequency: "weekly", priority: 0.6 },
    { url: abs("/sovety/"), changeFrequency: "weekly", priority: 0.5 },
    { url: abs("/sovety/kalkulyator-shin/"), changeFrequency: "monthly", priority: 0.5 },
    ...(await articles()),
    ...info.map((p) => ({ url: abs(p), changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
}

/** Все посадочные /shiny/…, в которых не меньше MIN_LANDING товаров — те же, что индексирует листинг */
let memo: { list: unknown; at: number; paths: string[] } | null = null;
export function landingPaths(): string[] {
  // тот же каталог — тот же список: карту сайта, IndexNow и аудит не заставляем считать его заново
  const list = catalog();
  if (!memo || memo.list !== list || Date.now() - memo.at > 5 * 60_000) memo = { list, at: Date.now(), paths: countLandingPaths() };
  return memo.paths;
}

function countLandingPaths(): string[] {
  const seasons = Object.keys(SEASON_NAME) as Season[];
  const diameters = Array.from(new Set(catalog().map((t) => t.diameter))).sort((a, b) => a - b);
  const filters: Filter[] = [
    ...seasons.map((season) => ({ season })),
    ...seasons.flatMap((season) => sizesList().map((s) => ({ season, width: s.width, profile: s.profile, diameter: s.diameter }))),
    ...sizesList().map((s) => ({ width: s.width, profile: s.profile, diameter: s.diameter })),
    ...brandsInStock().map((b) => ({ brand: b.slug })),
    ...brandsInStock().flatMap((b) => sizesList().map((s) => ({ brand: b.slug, width: s.width, profile: s.profile, diameter: s.diameter }))),
    { season: "winter", studded: true },
    { season: "winter", studded: false },
    ...diameters.map((diameter) => ({ diameter })),
    // хвост запросов (docs/research/seo-semantics.md P0): сезон + диаметр, шипы/нешипы + размер, бренд + сезон
    ...seasons.flatMap((season) => diameters.map((diameter) => ({ season, diameter }))),
    ...[true, false].flatMap((studded) => sizesList().map((s) => ({ season: "winter" as Season, studded, width: s.width, profile: s.profile, diameter: s.diameter }))),
    ...seasons.flatMap((season) => brandsInStock().map((b) => ({ season, brand: b.slug }))),
    // на них ведут плитки бренда и меню: «Pirelli R18», «зимние шипованные R16», «зимние шипованные Ikon»
    ...brandsInStock().flatMap((b) => diameters.map((diameter) => ({ brand: b.slug, diameter }))),
    ...[true, false].flatMap((studded) => [...diameters.map((diameter) => ({ season: "winter" as Season, studded, diameter })), ...brandsInStock().map((b) => ({ season: "winter" as Season, studded, brand: b.slug }))]),
  ];
  const out = new Set<string>(["/shiny/"]);
  // страницы, чей canonical ведёт на другую (тот же набор шин), в карту не кладём
  for (const f of filters) if (applyFilter(f).length >= MIN_LANDING && landingIndexable(f) && canonicalPath(f) === filterPath(f)) out.add(filterPath(f));
  // «сезон + размер/диаметр», которые недавно были полными: сезон кончился — страница остаётся в поиске
  for (const p of keptLandings()) out.add(p);
  // страницы моделей (/shiny/<бренд>/<модель>/) — с тем же порогом; модель временно ушла из каталога — страница остаётся
  for (const m of modelPages()) out.add(m.path);
  // «модель + диаметр» (/shiny/<бренд>/<модель>/r18/) — только модели в наличии, диаметр с порогом и при нескольких диаметрах
  for (const b of brandsInStock()) for (const m of brandModels(catalog(), b.slug)) for (const x of modelDiameters(m)) if (modelDiamIndexable(m, x.d, MIN_LANDING)) out.add(modelDiamPath(m, x.d));
  // «Зимние шины» и «Летние шины» — в карте сайта всегда, и вне сезона (страница индексируется круглый год)
  out.add(filterPath({ season: "winter" }));
  out.add(filterPath({ season: "summer" }));
  // бренды без наличия, но с описанием — тоже индексируются (страница с описанием и короткими ответами)
  for (const b of allBrands()) if (!brandsInStock().some((x) => x.slug === b.slug) && SEED_BRANDS[canonicalBrandSlug(b.slug)]?.about) out.add(filterPath({ brand: b.slug }));
  return [...out];
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const id = (await props.id) as Id;
  if (id === "pages") return pages();
  // дата изменения — когда у страницы сменился состав шин, цена или наличие (lib/lastmod.ts); нет даты — не пишем
  const lm = stampLastmod(landingPaths());
  const at = (p: string) => (lm[p] ? { lastModified: lm[p].at } : {});
  if (id === "landings") return landingPaths().map((p) => ({ url: abs(p), ...at(p), changeFrequency: "daily", priority: p === "/shiny/" ? 0.9 : 0.8 }));
  if (id === "tires") return catalog().map((t) => ({ url: abs(`/shina/${t.slug}/`), ...at(`/shina/${t.slug}/`), changeFrequency: "daily", priority: 0.6 }));
  return [];
}
