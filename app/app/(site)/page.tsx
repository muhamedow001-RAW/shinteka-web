import { pageMeta, pageTexts } from "@/lib/texts/render";
import CallButton from "@/components/CallButton";
import CallbackButton from "@/components/CallbackButton";
import Link from "@/components/Link";
import JsonLd from "@/components/JsonLd";
import { ORG_ID } from "@/lib/ld";
import BrandLogo, { hasBrandLogo } from "@/components/BrandLogo";
import SizePicker from "@/components/SizePicker";
import TireCard from "@/components/TireCard";
import YandexMap from "@/components/YandexMap";
import { brandsInStock, catalog, MIN_LANDING, popularSizes, applyFilter, canonicalPath, filterPath, pointQty, sizeLabel, type Filter } from "@/lib/catalog";
import { getActivePoints, getDelivery, getPrices } from "@/lib/store";
import { setFull } from "@/lib/prices";
import { ShMark } from "@/components/Logo";
import PriceSetTable from "@/components/PriceSetTable";
import { lineOf } from "@/lib/models";
import type { Tire } from "@/lib/types";
import { SITE } from "@/lib/site";
import { getSeasonMode, getSections } from "@/lib/store";
import { SEASON_CONTENT, heroSeason, homeSeason } from "@/lib/season";
import { homeIntent, intentFilter, intentTitle } from "./home-intent";

// ?season= и utm_* из рекламы меняют акцент главной, но это одна страница
export const generateMetadata = () => pageMeta("glavnaya", "/");

const ALL_CATEGORIES: { f: Filter; n: 1 | 2 | 3 }[] = [
  { f: { season: "winter", studded: true }, n: 1 },
  { f: { season: "winter", studded: false }, n: 2 },
  { f: { season: "summer" }, n: 3 },
];
const plural = (n: number, one: string, few: string, many: string) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many}`;
/** «23 модели · 164 позиции» — модели считаем так же, как на страницах каталога (обычная и SUV — одна) */
const countText = (items: Tire[]) => `${plural(new Set(items.map((t) => `${t.brand} ${lineOf(t.model)}`)).size, "модель", "модели", "моделей")} · ${plural(items.length, "позиция", "позиции", "позиций")}`;
const diameters = () => Array.from(new Set(catalog().map((t) => t.diameter))).sort((a, b) => a - b);

/** Главная собирается из блоков: порядок, видимость и тексты — в админке «Страницы и тексты» (lib/texts/pages/home.ts) */
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Home({ searchParams }: Props) {
  const [points, prices, delivery, mode, q, sections] = await Promise.all([getActivePoints(), getPrices(), getDelivery(), getSeasonMode(), searchParams, getSections()]);
  const v2 = sections.version === 2; // «продаём шины, а не точки» (админка «Главная» → Версия сайта)
  const season = homeSeason(mode, new Date(), q, catalog());
  const sc = SEASON_CONTENT[season];
  // заголовок и подбор первого экрана — под запрос посетителя (реклама: utm_term / ?season), иначе общий
  const intent = homeIntent(q);
  const pickerInit = { ...intent?.size, season: intent?.season ? SEASON_CONTENT[intent.season].slug : sc.slug };
  // текущий сезон — первым в плитках категорий
  const CATEGORIES = season === "summer" ? [...ALL_CATEGORIES.slice(2), ...ALL_CATEGORIES.slice(0, 2)] : ALL_CATEGORIES; // летние, затем зимние
  const sizeHref = (slug: string) => (sc.slug ? `/shiny/${sc.slug}/${slug}/` : `/shiny/${slug}/`);
  const shipFrom = Math.min(...delivery.zones.map((z) => z.price));
  const mountR16 = setFull(prices, "car", 16);
  const sizes = popularSizes(sc.season); // по спросу, затем по выбору
  const popular = sizes.slice(0, 5);
  const sizeChip = (s: (typeof sizes)[number]) => <Link key={s.slug} className="chip" href={sizeHref(s.slug)}>{sizeLabel(s)}</Link>;
  const rubs = (n: number) => n.toLocaleString("ru-RU") + " ₽";
  // подборка: под запрос (размер, бренд, сезон), иначе — сезон по дате
  const hitsPool = intent ? applyFilter(intentFilter(intent)) : catalog().filter((t) => !sc.season || t.season === sc.season);
  // сначала то, что уже лежит на наших точках (забрать сегодня), затем со склада; внутри — дешевле
  const hits = [...hitsPool].sort((a, b) => Number(pointQty(b) >= 4) - Number(pointQty(a) >= 4) || a.price - b.price).slice(0, 8);
  const names = Object.fromEntries(points.map((p) => [p.id, p.name]));

  const pointNames = points.map((p) => p.name);
  const t = await pageTexts("glavnaya", {
    "точки": pointNames.join(", "), "список точек": pointNames.join(" · "), "доставка от": rubs(shipFrom), "монтаж R16": mountR16 > 0 ? rubs(mountR16) : null, "точек": points.length, "размеров": sizes.length,
  });
  const heroTitle = intent && (intent.size || intent.brand || intent.studded !== undefined) ? intentTitle(intent) : t.r(`hero.h1_${heroSeason(mode, q)}`);

  // плитки сезона с числом и ценой «от»; весной и летом летние первыми (как и плитки под шапкой)
  const tilesV2 = () => (
    <section className="wrap section-tight">
      <div className="season-tiles">
        {CATEGORIES.map(({ f, n }) => {
          const list = applyFilter(f);
          return (
            <Link key={n} href={filterPath(f)} className={`season-tile ${f.season === "summer" ? "s" : "w"}`}>
              <b>{t.s(`categories.t${n}`)}</b><span className="muted small">{t.s(`categories.x${n}`)}</span>
              <em>{list.length ? `${list.length} шт · от ${rubs(Math.min(...list.map((x) => x.price)))}` : t.s("categories.none")}</em>
            </Link>
          );
        })}
        <div className="season-tile">
          <b>{t.s("categories.t4")}</b><span className="muted small">{t.s("categories.x4")}</span>
          <span className="season-diams">{diameters().map((d) => <Link key={d} href={canonicalPath({ diameter: d })}>R{d}</Link>)}</span>
        </div>
      </div>
    </section>
  );
  const tilesV1 = () => (
    <section className="wrap section-tight">
      <div className="cat-tiles">
        {CATEGORIES.map(({ f, n }) => (
          <Link key={n} href={filterPath(f)} className="cat-tile"><b>{t.s(`categories.t${n}`)}</b><span className="muted">{applyFilter(f).length ? countText(applyFilter(f)) : t.s("categories.none")}</span></Link>
        ))}
      </div>
    </section>
  );
  // получение и оплата одним блоком: точки — способ получить шины, а не отдельная тема
  const mountV2 = () => (
    <section className="wrap section">
      <h2>{t.r("mount.h2")}</h2>
      <div className="get-grid">
        <Link href="/tochki/" className="get-card"><b>{t.s("mount.t1")}</b><span>{t.s("mount.x1")}</span></Link>
        <Link href="/dostavka/" className="get-card"><b>{t.s("mount.t2")}</b><span>{t.s("mount.x2")}</span></Link>
        <Link href="/shinomontazh/ceny/" className="get-card"><b>{t.s("mount.t3")}</b><span>{t.s("mount.x3")}</span></Link>
        <div className="get-card"><b>{t.s("mount.t4")}</b><span>{t.r("mount.x4")}</span></div>
      </div>
    </section>
  );
  const mountV1 = () => (
    <section className="wrap section">
      <div className="grid-2 mount">
        <div>
          <h2>{t.r("mount1.h2")}</h2>
          {t.p("mount1.text", { className: "muted" })}
          <div style={{ marginTop: 16 }}><PriceSetTable prices={prices} limit={7} /></div>
          <div className="row" style={{ marginTop: 24 }}>
            <Link className="btn btn-primary" href="/tochki/">{t.s("mount1.b1")}</Link>
            <Link className="btn btn-quiet" href="/shinomontazh/ceny/">{t.s("mount1.b2")}</Link>
            <Link href="/shiny-s-ustanovkoy/">{t.s("mount1.link")}</Link>
          </div>
        </div>
        <div>
          <YandexMap apiKey={SITE.ymapsKey} points={points.map((p) => ({ ...p, href: `/shinomontazh/${p.slug}/` }))} height={380} />
          <ul className="pt-list">
            {points.map((p) => <li key={p.id}><Link href={`/shinomontazh/${p.slug}/`}><b>{p.name}</b></Link><span className="small muted">{p.address} · {p.hours}</span></li>)}
          </ul>
        </div>
      </div>
    </section>
  );

  const blocks = t.flow({
    hero: (
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-card">
            <h1 className="display">{heroTitle}</h1>
            {t.p("hero.lead", { className: "lead" })}
            <SizePicker initial={pickerInit} brand={intent?.brand?.slug} />
            {popular.length > 0 && <p className="hero-pop small">{t.s("hero.pop")} {popular.map((s) => <Link key={s.slug} href={sizeHref(s.slug)}>{sizeLabel(s)}</Link>)}</p>}
          </div>
          {v2 ? (
            <aside className="hero-side hero-buy" aria-label={t.s("buy.h")}>
              <b className="hero-buy-h">{t.r("buy.h")}</b>
              <ul className="buy-list">
                {([["₽", 1], ["✓", 2], ["→", 3], ["●", 4]] as const).map(([ic, n]) => <li key={n}><span className="buy-ic" aria-hidden="true">{ic}</span><span><b>{t.r(`buy.t${n}`)}</b>{t.r(`buy.x${n}`)}</span></li>)}
              </ul>
              <div className="row" style={{ gap: 12, flexWrap: "wrap" }}><CallButton /><CallbackButton variant="link" className="cb-on-dark" /></div>
            </aside>
          ) : (
            <aside className="hero-side" aria-label="Коротко о Шинтеке">
              <div className="hero-side-head"><span className="logo-sh"><ShMark size={22} /></span><b>{t.r("side1.h")}</b></div>
              {t.p("side1.text")}
              <div className="row" style={{ gap: 12, flexWrap: "wrap" }}><CallButton /><CallbackButton variant="link" className="cb-on-dark" /></div>
              <div className="hero-facts">
                {mountR16 > 0 && <Link href="/shinomontazh/ceny/"><b className="num">{rubs(mountR16)}</b>{t.s("side1.mount")}</Link>}
                <Link href="/dostavka/"><b className="num">от {rubs(shipFrom)}</b>{t.s("side1.ship")}</Link>
                <Link href="/tochki/"><b>{points.length} точки</b>{pointNames.join(", ")}</Link>
                <Link href="/tochki/"><b>{t.s("side1.hours")}</b>{t.s("side1.hoursText")}</Link>
              </div>
            </aside>
          )}
        </div>
      </section>
    ),
    categories: v2 ? tilesV2() : tilesV1(),
    usp: (
      <section className="wrap section-tight">
        <div className="usp">{t.rows("usp.list").map((x) => <div key={x.title}><b>{t.rich(x.title)}</b><span>{t.rich(x.text)}</span></div>)}</div>
      </section>
    ),
    // заголовок «в наличии» без единой шины хуже, чем без блока
    hits: hits.length > 0 && (
      <section className="wrap section">
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 24 }}>
          <h2 style={{ margin: 0 }}>{intent ? intentTitle(intent).replace(/ в Санкт-Петербурге — .*$/, " в наличии") : t.r(`hits.h2_${season}`)}</h2>
          {intent ? <Link href={filterPath(intentFilter(intent))}>Все подходящие шины →</Link> : <Link href={sc.hitsLink.href}>{t.s(`hits.link_${season}`)}</Link>}
        </div>
        <div className="grid-4">{hits.map((x) => <TireCard key={x.id} t={x} names={names} />)}</div>
      </section>
    ),
    sizes: sizes.length > 0 && (
      <section className="wrap section">
        <h2>{t.r(`sizes.h2_${season}`)}</h2>
        <div className="row">{sizes.slice(0, 16).map(sizeChip)}</div>
        {sizes.length > 16 && <details className="faq" style={{ marginTop: 12 }}><summary>{t.r("sizes.all")}</summary><div className="row" style={{ marginTop: 12 }}>{sizes.slice(16).map(sizeChip)}</div></details>}
        <h3 style={{ marginTop: 24 }}>{t.r(`sizes.h3_${season}`)}</h3>
        <div className="row" style={{ marginTop: 12 }}>{diameters().filter((d) => applyFilter({ season: sc.season, diameter: d }).length >= MIN_LANDING).map((d) => <Link key={d} className="chip" href={filterPath({ season: sc.season, diameter: d })}>{sc.diamLabel} R{d}</Link>)}</div>
      </section>
    ),
    brands: (
      <section className="wrap section-tight">
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 16 }}>
          <h2 style={{ margin: 0 }}>{t.r("brands.h2")}</h2>
          <Link href="/brendy/">{t.s("brands.all")}</Link>
        </div>
        <div className="brand-row">
          {brandsInStock().map((x) => <Link key={x.slug} href={filterPath({ brand: x.slug })} aria-label={x.name}>{hasBrandLogo(x.slug) ? <BrandLogo slug={x.slug} name={x.name} height={24} /> : null}<b>{x.name}</b><span className="small muted">{plural(applyFilter({ brand: x.slug }).length, "шина", "шины", "шин")}</span></Link>)}
        </div>
      </section>
    ),
    mount: v2 ? mountV2() : mountV1(),
    advice: (
      <section className="wrap section">
        <div className="advice">
          <span className="advice-ic" aria-hidden="true"><ShMark size={30} /></span>
          <div>
            <h3>{t.r("advice.h3")}</h3>
            {t.p(`advice.text_${season}`, { className: "muted" })}
            <Link href={t.href(`advice.href_${season}`)}>{t.s(`advice.link_${season}`)}</Link>
          </div>
        </div>
      </section>
    ),
  }, "wrap section-tight");

  // имя сайта для выдачи Google берёт из WebSite на главной
  const site = { "@context": "https://schema.org", "@type": "WebSite", name: SITE.name, alternateName: ["Shinteka", new URL(SITE.url).hostname], url: `${SITE.url}/`, inLanguage: "ru", publisher: { "@id": ORG_ID } };
  return <>{blocks}<JsonLd data={site} /></>;
}
