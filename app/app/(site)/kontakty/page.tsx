import Link from "@/components/Link";
import CallbackButton from "@/components/CallbackButton";
import YandexMap from "@/components/YandexMap";
import { Crumbs } from "@/components/JsonLd";
import { getActivePoints } from "@/lib/store";
import { SITE, ymapsUrl } from "@/lib/site";
import { pageMeta, pageTexts } from "@/lib/texts/render";

// точки меняются в админке — пересобираем страницу не реже раза в 5 минут
export const revalidate = 300;

export const generateMetadata = () => pageMeta("kontakty", "/kontakty/");

const tel = (s: string) => `tel:${s.replace(/[^\d+]/g, "")}`;

export default async function Kontakty() {
  const [points, t] = await Promise.all([getActivePoints(), pageTexts("kontakty")]);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Контакты" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        {t.p("hero.lead", { className: "lead" })}
        <p><CallbackButton variant="quiet" label={t.s("hero.cb")} /> <span className="small muted">{t.r("hero.cbNote")}</span></p>
      </section>

      {t.on("points") && <>
        <YandexMap apiKey={SITE.ymapsKey} points={points.map((p) => ({ ...p, href: `/shinomontazh/${p.slug}/` }))} height={420} />

        <div className="grid-3" style={{ marginTop: 24 }}>
          {points.map((p) => (
            <div key={p.id} className="card stack">
              <h2 className="h3">{p.name}</h2>
              <span>{p.address}</span>
              <span className="small muted">{p.hours}</span>
              <a href={tel(p.phone)}>{p.phone}</a>
              <div className="row">
                <Link className="btn btn-quiet btn-sm" href={`/shinomontazh/${p.slug}/`}>{t.s("points.about")}</Link>
                <a className="btn btn-quiet btn-sm" href={ymapsUrl(p.address)} target="_blank" rel="noopener">{t.s("points.map")}</a>
              </div>
            </div>
          ))}
        </div>
      </>}

      {t.flow({
        legal: (
          <section className="section-tight prose">
            <h2>{t.r("legal.h2")}</h2>
            {t.p("legal.text", { className: "muted" })}
          </section>
        ),
        more: (
          <section className="section-tight prose">
            <h2>{t.r("more.h2")}</h2>
            <ul>{t.li("more.list")}</ul>
          </section>
        ),
      })}
    </div>
  );
}
