import Link from "@/components/Link";
import YandexMap from "@/components/YandexMap";
import { Crumbs } from "@/components/JsonLd";
import { getActivePoints } from "@/lib/store";
import { SITE, ymapsUrl } from "@/lib/site";
import { pageMeta, pageTexts } from "@/lib/texts/render";

export const generateMetadata = () => pageMeta("tochki", "/tochki/");

export default async function Tochki() {
  const [points, t] = await Promise.all([getActivePoints(), pageTexts("tochki")]);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Точки на карте" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        {t.p("hero.lead", { className: "lead" })}
      </section>
      <YandexMap apiKey={SITE.ymapsKey} points={points.map((p) => ({ ...p, href: `/shinomontazh/${p.slug}/` }))} height={480} />
      <div className="grid-3" style={{ marginTop: 24 }}>
        {points.map((p) => (
          <div key={p.id} className="card stack">
            <h2 className="h3">{p.name}</h2>
            <span>{p.address}</span>
            <span className="small muted">{p.hours}</span>
            <div className="row">
              <Link className="btn btn-quiet btn-sm" href={`/shinomontazh/${p.slug}/`}>{t.s("cards.about")}</Link>
              <a className="btn btn-quiet btn-sm" href={ymapsUrl(p.address)} target="_blank" rel="noopener">{t.s("cards.map")}</a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
