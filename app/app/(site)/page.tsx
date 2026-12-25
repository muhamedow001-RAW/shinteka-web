import { Fragment } from "react";
import { og } from "@/lib/seo";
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
import { getActivePoints, getDelivery, getHome, getPrices } from "@/lib/store";
import { setFull } from "@/lib/prices";
import { ShMark } from "@/components/Logo";
import PriceSetTable from "@/components/PriceSetTable";
import type { HomeBlock } from "@/lib/home";
import { lineOf } from "@/lib/models";
import type { Tire } from "@/lib/types";
import { SITE } from "@/lib/site";
import { getSeasonMode, getSections } from "@/lib/store";
import { LEGACY_WINTER, SEASON_CONTENT, heroSeason, homeSeason } from "@/lib/season";
import { homeIntent, intentFilter, intentTitle } from "./home-intent";
import type { Metadata } from "next";

// ?season= и utm_* из рекламы меняют акцент главной, но это одна страница
export const metadata: Metadata = { alternates: { canonical: "/" }, openGraph: og("/") };

const ALL_CATEGORIES: { f: Filter; label: string }[] = [
  { f: { season: "winter", studded: true }, label: "Зимние шипованные" },
  { f: { season: "winter", studded: false }, label: "Зимние нешипованные" },
  { f: { season: "summer" }, label: "Летние" },
];
const plural = (n: number, one: string, few: string, many: string) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many}`;
/** «23 модели · 164 позиции» — модели считаем так же, как на страницах каталога (обычная и SUV — одна) */
const countText = (items: Tire[]) => `${plural(new Set(items.map((t) => `${t.brand} ${lineOf(t.model)}`)).size, "модель", "модели", "моделей")} · ${plural(items.length, "позиция", "позиции", "позиций")}`;
const diameters = () => Array.from(new Set(catalog().map((t) => t.diameter))).sort((a, b) => a - b);

/** Ссылка из админки: свои пути — через Link, внешние — обычной ссылкой */
const Go = ({ l, className }: { l: NonNullable<HomeBlock["link"]>; className?: string }) =>
  l.href.startsWith("/") ? <Link className={className} href={l.href}>{l.label}</Link> : <a className={className} href={l.href} rel="noopener">{l.label}</a>;

/** Главная собирается из блоков: порядок, видимость и тексты — в админке «Главная» */
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Свой текст из админки или, если пусто (или старый зимний по умолчанию), — текст сезона */
const own = (x: string | undefined) => (x && !LEGACY_WINTER.has(x) ? x : "");

export default async function Home({ searchParams }: Props) {
  const [points, prices, blocks, delivery, mode, q, sections] = await Promise.all([getActivePoints(), getPrices(), getHome(), getDelivery(), getSeasonMode(), searchParams, getSections()]);
  const v2 = sections.version === 2; // «продаём шины, а не точки» (админка «Главная» → Версия сайта)
  const season = homeSeason(mode, new Date(), q, catalog());
  const sc = SEASON_CONTENT[season];
  // заголовок и подбор первого экрана — под запрос посетителя (реклама: utm_term / ?season), иначе общий
  const intent = homeIntent(q);
  const heroTitle = intent && (intent.size || intent.brand || intent.studded !== undefined) ? intentTitle(intent) : SEASON_CONTENT[heroSeason(mode, q)].heroTitle;
  const pickerInit = { ...intent?.size, season: intent?.season ? SEASON_CONTENT[intent.season].slug : sc.slug };
  // текущий сезон — первым в плитках категорий
  const CATEGORIES = season === "summer" ? [...ALL_CATEGORIES.slice(2), ...ALL_CATEGORIES.slice(0, 2)] : ALL_CATEGORIES; // летние, затем зимние
  const sizeHref = (slug: string) => (sc.slug ? `/shiny/${sc.slug}/${slug}/` : `/shiny/${slug}/`);
  const linkOf = (l: HomeBlock["link"], auto: { label: string; href: string }) => (l && own(l.label) ? l : auto);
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

  const render = (b: HomeBlock) => {
    switch (b.type) {
      case "hero":
        return (
          <section className="hero">
            <div className="wrap hero-grid">
              <div className="hero-card">
                <h1 className="display">{intent ? heroTitle : own(b.title) || heroTitle}</h1>
                <p className="lead">{b.text}</p>
                <SizePicker initial={pickerInit} brand={intent?.brand?.slug} />
                {popular.length > 0 && <p className="hero-pop small">Часто ищут: {popular.map((s) => <Link key={s.slug} href={sizeHref(s.slug)}>{sizeLabel(s)}</Link>)}</p>}
              </div>
              {v2 ? (
                <aside className="hero-side hero-buy" aria-label="Как купить">
                  <b className="hero-buy-h">Как купить</b>
                  <ul className="buy-list">
                    <li><span className="buy-ic" aria-hidden="true">₽</span><span><b>Цена за 1 и за 4 шт. сразу</b>монтаж считаем в корзине, если нужен</span></li>
                    <li><span className="buy-ic" aria-hidden="true">✓</span><span><b>Самовывоз бесплатно через 1–2 дня</b>с точки, которая ближе: {points.map((p) => p.name).join(", ")}</span></li>
                    <li><span className="buy-ic" aria-hidden="true">→</span><span><b>Доставка по СПб и ЛО от {rubs(shipFrom)}</b><Link href="/dostavka/">зоны и цена на карте</Link></span></li>
                    <li><span className="buy-ic" aria-hidden="true">●</span><span><b>Оплата при получении</b>сообщим о готовности — уведомление или звонок</span></li>
                  </ul>
                  <div className="row" style={{ gap: 12, flexWrap: "wrap" }}><CallButton /><CallbackButton variant="link" className="cb-on-dark" /></div>
                </aside>
              ) : (
              <aside className="hero-side" aria-label="Коротко о Шинтеке">
                <div className="hero-side-head"><span className="logo-sh"><ShMark size={22} /></span><b>Не знаете размер?</b></div>
                <p>Он написан на боковине шины — например, 205/55 R16. Не нашли — спросите мастера.</p>
                <div className="row" style={{ gap: 12, flexWrap: "wrap" }}><CallButton /><CallbackButton variant="link" className="cb-on-dark" /></div>
                <div className="hero-facts">
                  {mountR16 > 0 && <Link href="/shinomontazh/ceny/"><b className="num">{rubs(mountR16)}</b>шиномонтаж R16, 4 колеса</Link>}
                  <Link href="/dostavka/"><b className="num">от {rubs(shipFrom)}</b>доставка по СПб</Link>
                  <Link href="/tochki/"><b>{points.length} точки</b>{points.map((p) => p.name).join(", ")}</Link>
                  <Link href="/tochki/"><b>9:00–20:00</b>ежедневно, живая очередь</Link>
                </div>
              </aside>
              )}
            </div>
          </section>
        );
      case "categories":
        if (v2) {
          // плитки сезона с числом и ценой «от»; весной и летом летние первыми (как и плитки под шапкой)
          const summerFirst = season === "summer";
          const items: { f: Filter; label: string; sub: string; cls: string }[] = [
            { f: { season: "winter", studded: true }, label: "Зимние шипованные", sub: "для льда и поездок за город", cls: "w" },
            { f: { season: "winter", studded: false }, label: "Зимние нешипованные", sub: "липучка для города", cls: "w" },
            { f: { season: "summer" }, label: "Летние шины", sub: "дождь, ямы, трамвайные пути", cls: "s" },
          ];
          const ordered = summerFirst ? [items[2], items[0], items[1]] : items;
          return (
            <section className="wrap section-tight">
              <div className="season-tiles">
                {ordered.map(({ f, label, sub, cls }) => {
                  const list = applyFilter(f);
                  const min = list.length ? Math.min(...list.map((t) => t.price)) : 0;
                  return (
                    <Link key={label} href={filterPath(f)} className={`season-tile ${cls}`}>
                      <b>{label}</b><span className="muted small">{sub}</span>
                      <em>{list.length ? `${list.length} шт · от ${rubs(min)}` : "сейчас нет в наличии"}</em>
                    </Link>
                  );
                })}
                <div className="season-tile">
                  <b>Шины по диаметру</b><span className="muted small">все размеры в наличии</span>
                  <span className="season-diams">{diameters().map((d) => <Link key={d} href={canonicalPath({ diameter: d })}>R{d}</Link>)}</span>
                </div>
              </div>
            </section>
          );
        }
        return (
          <section className="wrap section-tight">
            <div className="cat-tiles">
              {CATEGORIES.map(({ f, label }) => (
                <Link key={label} href={filterPath(f)} className="cat-tile"><b>{label}</b><span className="muted">{applyFilter(f).length ? countText(applyFilter(f)) : "сейчас нет в наличии"}</span></Link>
              ))}
            </div>
          </section>
        );
      case "usp":
        return (
          <section className="wrap section-tight">
            <div className="usp">{(b.items ?? []).map((x) => <div key={x.title}><b>{x.title}</b><span>{x.text}</span></div>)}</div>
          </section>
        );
      case "hits":
        if (!hits.length) return null; // заголовок «в наличии» без единой шины хуже, чем без блока
        return (
          <section className="wrap section">
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 24 }}>
              <h2 style={{ margin: 0 }}>{intent ? intentTitle(intent).replace(/ в Санкт-Петербурге — .*$/, " в наличии") : own(b.title) || sc.hitsTitle}</h2>
              <Go l={intent ? { label: "Все подходящие шины →", href: filterPath(intentFilter(intent)) } : linkOf(b.link, sc.hitsLink)} />
            </div>
            <div className="grid-4">{hits.map((t) => <TireCard key={t.id} t={t} names={names} />)}</div>
          </section>
        );
      case "sizes":
        if (!sizes.length) return null;
        return (
          <section className="wrap section">
            <h2>{own(b.title) || sc.sizesTitle}</h2>
            <div className="row">{sizes.slice(0, 16).map(sizeChip)}</div>
            {sizes.length > 16 && <details className="faq" style={{ marginTop: 12 }}><summary>Все размеры в наличии: {sizes.length}</summary><div className="row" style={{ marginTop: 12 }}>{sizes.slice(16).map(sizeChip)}</div></details>}
            <h3 style={{ marginTop: 24 }}>{own(b.text) || sc.sizesDiamTitle}</h3>
            <div className="row" style={{ marginTop: 12 }}>{diameters().filter((d) => applyFilter({ season: sc.season, diameter: d }).length >= MIN_LANDING).map((d) => <Link key={d} className="chip" href={filterPath({ season: sc.season, diameter: d })}>{sc.diamLabel} R{d}</Link>)}</div>
          </section>
        );
      case "brands":
        return (
          <section className="wrap section-tight">
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 16 }}>
              <h2 style={{ margin: 0 }}>{b.title}</h2>
              <Link href="/brendy/">Все бренды →</Link>
            </div>
            <div className="brand-row">
              {brandsInStock().map((x) => <Link key={x.slug} href={filterPath({ brand: x.slug })} aria-label={x.name}>{hasBrandLogo(x.slug) ? <BrandLogo slug={x.slug} name={x.name} height={24} /> : null}<b>{x.name}</b><span className="small muted">{plural(applyFilter({ brand: x.slug }).length, "шина", "шины", "шин")}</span></Link>)}
            </div>
          </section>
        );
      case "mount":
        if (v2) {
          // получение и оплата одним блоком: точки — способ получить шины, а не отдельная тема
          return (
            <section className="wrap section">
              <h2>Получение и оплата</h2>
              <div className="get-grid">
                <Link href="/tochki/" className="get-card"><b>Самовывоз — бесплатно</b><span>{points.map((p) => p.name).join(" · ")}, ежедневно 9:00–20:00. Адреса и маршрут →</span></Link>
                <Link href="/dostavka/" className="get-card"><b>Доставка от {rubs(shipFrom)}</b><span>по Санкт-Петербургу и Ленобласти, цена по зонам на карте →</span></Link>
                <Link href="/shinomontazh/ceny/" className="get-card"><b>Монтаж при получении</b><span>{mountR16 > 0 ? `R16 — ${rubs(mountR16)} за 4 колеса. ` : ""}Все цены →</span></Link>
                <div className="get-card"><b>Оплата при получении</b><span>без предоплаты; со склада готовим 1–2 дня и привозим на точку бесплатно</span></div>
              </div>
            </section>
          );
        }
        return (
          <section className="wrap section">
            <div className="grid-2 mount">
              <div>
                <h2>{b.title}</h2>
                <p className="muted">{b.text}</p>
                <div style={{ marginTop: 16 }}><PriceSetTable prices={prices} limit={7} /></div>
                <div className="row" style={{ marginTop: 24 }}>
                  <Link className="btn btn-primary" href="/tochki/">Адреса точек</Link>
                  <Link className="btn btn-quiet" href="/shinomontazh/ceny/">Все цены</Link>
                  <Link href="/shiny-s-ustanovkoy/">Как купить шины с установкой →</Link>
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
      case "advice":
        return (
          <section className="wrap section">
            <div className="advice">
              <span className="advice-ic" aria-hidden="true"><ShMark size={30} /></span>
              <div>
                <h3>{b.title}</h3>
                <p className="muted">{own(b.text) || sc.advice.text}</p>
                <Go l={linkOf(b.link, sc.advice.link)} />
              </div>
            </div>
          </section>
        );
      case "text":
        return (
          <section className="wrap section-tight">
            <div className="panel home-text">
              {b.title && <h2>{b.title}</h2>}
              {b.text.split(/\n{2,}/).map((p, i) => <p key={i} className="muted">{p}</p>)}
              {b.link && <Go l={b.link} className="btn btn-primary" />}
            </div>
          </section>
        );
    }
  };

  // имя сайта для выдачи Google берёт из WebSite на главной
  const site = { "@context": "https://schema.org", "@type": "WebSite", name: SITE.name, alternateName: ["Shinteka", new URL(SITE.url).hostname], url: `${SITE.url}/`, inLanguage: "ru", publisher: { "@id": ORG_ID } };
  return <>{blocks.filter((b) => b.visible).map((b) => <Fragment key={b.id}>{render(b)}</Fragment>)}<JsonLd data={site} /></>;
}
