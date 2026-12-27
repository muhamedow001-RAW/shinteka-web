import Link from "@/components/Link";
import { Crumbs } from "@/components/JsonLd";
import { offerSeason } from "@/lib/season";
import { SEASON_NAME, catalog, MIN_LANDING, popularSizes, applyFilter, filterPath, sizeLabel } from "@/lib/catalog";
import PriceSetTable from "@/components/PriceSetTable";
import { getActivePoints, getPrices } from "@/lib/store";
import { pageMeta, pageTexts } from "@/lib/texts/render";

// точки меняются в админке
export const revalidate = 300;

export const generateMetadata = () => pageMeta("ustanovka", "/shiny-s-ustanovkoy/");

export default async function TiresWithFitting() {
  const [points, prices] = await Promise.all([getActivePoints(), getPrices()]);
  const season = offerSeason(catalog()); // с марта — летние, с сентября — зимние
  const name = SEASON_NAME[season];
  const t = await pageTexts("ustanovka", { "сезон": name.many.toLowerCase(), "Сезон": name.many });
  const sizes = popularSizes(season).slice(0, 16);
  const diameters = Array.from(new Set(catalog().map((x) => x.diameter))).sort((a, b) => a - b).filter((d) => applyFilter({ season, diameter: d }).length >= MIN_LANDING);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "Шины с установкой" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        {t.p("hero.lead", { className: "lead" })}
        <div className="row" style={{ marginTop: 24 }}>
          <Link className="btn btn-primary" href={filterPath({ season })}>{t.s("hero.b1")}</Link>
          <Link className="btn btn-quiet" href="/tochki/">{t.s("hero.b2")}</Link>
        </div>
      </section>

      {t.flow({
        steps: (
      <section className="section-tight">
        <h2>{t.r("steps.h2")}</h2>
        <ol className="steps">
          {t.rows("steps.list").map((x, i) => <li key={i}><b>{t.rich(x.title)}</b><span className="muted">{t.rich(x.text)}</span></li>)}
        </ol>
      </section>
        ),
        prices: (
      <section className="section-tight grid-2">
        <div>
          <h2>{t.r("prices.h2")}</h2>
          <PriceSetTable prices={prices} />
          <p className="small muted" style={{ marginTop: 8 }}><Link href="/shinomontazh/ceny/">{t.s("prices.link")}</Link></p>
        </div>
        <div>
          <h2>{t.r("prices.h2b")}</h2>
          <ul className="stack" style={{ listStyle: "none" }}>
            {points.map((p) => <li key={p.id} className="card"><Link href={`/shinomontazh/${p.slug}/`}><b>{p.name}</b></Link><div className="small muted">{p.address}{p.hours ? ` · ${p.hours}` : ""}</div></li>)}
          </ul>
          <p style={{ marginTop: 12 }}><Link href="/tochki/">{t.s("prices.linkB")}</Link></p>
        </div>
      </section>
        ),
        sizes: (
      <section className="section-tight">
        <h2>{t.r("sizes.h2")}</h2>
        <div className="row">{sizes.map((s) => <Link key={s.slug} className="chip" href={`/shiny/${name.slug}/${s.slug}/`}>{sizeLabel(s)}</Link>)}</div>
        {diameters.length > 0 && <div className="row" style={{ marginTop: 12 }}>{diameters.map((d) => <Link key={d} className="chip" href={filterPath({ season, diameter: d })}>{name.many} R{d}</Link>)}</div>}
      </section>
        ),
        faq: (<>
      <section className="section-tight prose">
        <h2>{t.r("faq.h2")}</h2>
        {t.faq("faq.list")}
      </section>
      {t.faqLd("faq.list")}
        </>),
      })}
    </div>
  );
}
