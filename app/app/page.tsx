import { Fragment } from "react";
import Image from "next/image";
import Link from "next/link";
import SizePicker from "@/components/SizePicker";
import TireCard from "@/components/TireCard";
import YandexMap from "@/components/YandexMap";
import { CATALOG, MIN_LANDING, SIZES_LIST, applyFilter, filterPath, pointQty, sizeLabel, type Filter } from "@/lib/catalog";
import { getActivePoints, getHome, getPrices } from "@/lib/store";
import PriceSetTable from "@/components/PriceSetTable";
import type { HomeBlock } from "@/lib/home";
import { SITE } from "@/lib/site";

const CATEGORIES: { f: Filter; label: string }[] = [
  { f: { season: "winter", studded: true }, label: "Зимние шипованные" },
  { f: { season: "winter", studded: false }, label: "Зимние нешипованные" },
  { f: { season: "summer" }, label: "Летние" },
  { f: { season: "allseason" }, label: "Всесезонные" },
];
const DIAMETERS = Array.from(new Set(CATALOG.map((t) => t.diameter))).sort((a, b) => a - b);

/** Ссылка из админки: свои пути — через Link, внешние — обычной ссылкой */
const Go = ({ l, className }: { l: NonNullable<HomeBlock["link"]>; className?: string }) =>
  l.href.startsWith("/") ? <Link className={className} href={l.href}>{l.label}</Link> : <a className={className} href={l.href} rel="noopener">{l.label}</a>;

/** Главная собирается из блоков: порядок, видимость и тексты — в админке «Главная» */
export default async function Home() {
  const [points, prices, blocks] = await Promise.all([getActivePoints(), getPrices(), getHome()]);
  const hits = CATALOG.filter((t) => t.season === "winter" && pointQty(t) >= 4).sort((a, b) => a.price - b.price).slice(0, 8);
  const names = Object.fromEntries(points.map((p) => [p.id, p.name]));

  const render = (b: HomeBlock) => {
    switch (b.type) {
      case "hero":
        return (
          <section className="hero">
            <div className="wrap hero-in">
              <div>
                <h1 className="display">{b.title}</h1>
                <p className="lead">{b.text} {points.length} точки в СПб и Ленобласти.</p>
              </div>
              <Image src="/brand/owl.svg" alt="Помощник Шинтеки" width={180} height={180} className="hero-owl" />
            </div>
            <div className="wrap"><SizePicker /></div>
          </section>
        );
      case "categories":
        return (
          <section className="wrap section-tight">
            <div className="cat-tiles">
              {CATEGORIES.map(({ f, label }) => (
                <Link key={label} href={filterPath(f)} className="cat-tile"><b>{label}</b><span className="muted">{applyFilter(f).length} моделей</span></Link>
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
        return (
          <section className="wrap section">
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 24 }}>
              <h2 style={{ margin: 0 }}>{b.title}</h2>
              {b.link && <Go l={b.link} />}
            </div>
            <div className="grid-4">{hits.map((t) => <TireCard key={t.id} t={t} names={names} />)}</div>
          </section>
        );
      case "sizes":
        return (
          <section className="wrap section">
            <h2>{b.title}</h2>
            <div className="row">{SIZES_LIST.filter((s) => applyFilter({ season: "winter", width: s.width, profile: s.profile, diameter: s.diameter }).length > 0).map((s) => <Link key={s.slug} className="chip" href={`/shiny/zimnie/${s.slug}/`}>{sizeLabel(s)}</Link>)}</div>
            {b.text && <h3 style={{ marginTop: 24 }}>{b.text}</h3>}
            <div className="row" style={{ marginTop: 12 }}>{DIAMETERS.filter((d) => applyFilter({ season: "winter", diameter: d }).length >= MIN_LANDING).map((d) => <Link key={d} className="chip" href={filterPath({ season: "winter", diameter: d })}>Зимние R{d}</Link>)}</div>
          </section>
        );
      case "mount":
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
              <Image src="/brand/owl-advice.svg" alt="" width={96} height={96} />
              <div>
                <h3>{b.title}</h3>
                <p className="muted">{b.text}</p>
                {b.link && <Go l={b.link} />}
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

  return <>{blocks.filter((b) => b.visible).map((b) => <Fragment key={b.id}>{render(b)}</Fragment>)}</>;
}
