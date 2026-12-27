import Link from "@/components/Link";
import { Crumbs } from "@/components/JsonLd";
import ZonesMap from "@/components/ZonesMap";
import { getActivePoints, getDelivery } from "@/lib/store";
import { SITE } from "@/lib/site";
import { pageMeta, pageTexts } from "@/lib/texts/render";

// точки меняются в админке — пересобираем страницу не реже раза в 5 минут
export const revalidate = 300;

const vars = async () => ({ "цена от": `${Math.min(...(await getDelivery()).zones.map((z) => z.price)).toLocaleString("ru-RU")} ₽` });
export const generateMetadata = async () => pageMeta("dostavka", "/dostavka/", await vars());

export default async function Dostavka() {
  const [points, delivery, t] = await Promise.all([getActivePoints(), getDelivery(), vars().then((v) => pageTexts("dostavka", v))]);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Доставка и оплата" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        {t.p("hero.lead", { className: "lead" })}
      </section>

      {t.flow({
        pickup: (
          <section className="section-tight">
            <h2>{t.r("pickup.h2")}</h2>
            {t.p("pickup.text", { className: "muted prose" })}
            <div className="grid-3" style={{ marginTop: 16 }}>
              {points.map((p) => (
                <div key={p.id} className="card stack">
                  <h3>{p.name}</h3>
                  <span>{p.address}</span>
                  <span className="small muted">{p.hours}</span>
                  <Link href={`/shinomontazh/${p.slug}/`}>{t.s("pickup.link")}</Link>
                </div>
              ))}
            </div>
          </section>
        ),
        zones: (
          <>
            <section className="section-tight prose">
              <h2>{t.r("zones.h2")}</h2>
              {t.p("zones.text")}
            </section>
            <ZonesMap data={delivery} apiKey={SITE.ymapsKey} />
          </>
        ),
        pay: (
          <section className="section-tight prose">
            <h2>{t.r("pay.h2")}</h2>
            {t.p("pay.text")}
          </section>
        ),
        faq: (
          <section className="section-tight prose">
            <h2>{t.r("faq.h2")}</h2>
            {t.faq("faq.list")}
          </section>
        ),
      })}
    </div>
  );
}
