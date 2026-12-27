import { Fragment } from "react";
import Link from "@/components/Link";
import { Crumbs } from "@/components/JsonLd";
import { brandsInStock, catalog, rub } from "@/lib/catalog";
import { setFull } from "@/lib/prices";
import { getActivePoints, getDelivery, getPrices } from "@/lib/store";
import { pageMeta, pageTexts } from "@/lib/texts/render";

// каталог и точки меняются — пересобираем страницу не реже раза в 5 минут
export const revalidate = 300;

const vars = async () => {
  const [prices, { zones }] = await Promise.all([getPrices(), getDelivery()]);
  const tires = catalog(), ship = zones.map((z) => z.price);
  return {
    "позиций": tires.length.toLocaleString("ru-RU"), "цена шины": tires.length ? rub(Math.min(...tires.map((t) => t.price))) : null,
    "монтаж R16": rub(setFull(prices, "car", 16)), "цены доставки": ship.length ? `${rub(Math.min(...ship))}–${rub(Math.max(...ship))}` : null,
  };
};
export const generateMetadata = async () => pageMeta("o-nas", "/o-nas/", await vars());

/** Страница-справка: каждый факт отдельной строкой и из данных сайта — её удобно цитировать поиску и ИИ-помощникам */
export default async function ONas() {
  const [points, t] = await Promise.all([getActivePoints(), vars().then((v) => pageTexts("o-nas", v))]);
  const brands = brandsInStock();
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "О нас" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        {t.p("hero.lead", { className: "lead" })}
      </section>

      {t.flow({
        facts: (
          <section className="section-tight">
            <h2>{t.r("facts.h2")}</h2>
            <table className="t">
              <tbody>
                <tr><th>{t.r("facts.sellName")}</th><td>{t.r("facts.sell")}{t.r("facts.stock")}</td></tr>
                {brands.length > 0 && <tr><th>{t.r("facts.brands")}</th><td>{brands.map((b, i) => <span key={b.slug}>{i > 0 && ", "}<Link href={`/shiny/${b.slug}/`}>{b.name}</Link></span>)}</td></tr>}
                {points.map((p) => <tr key={p.id}><th>Точка {p.name}</th><td><Link href={`/shinomontazh/${p.slug}/`}>{p.address}</Link> · {p.hours.toLowerCase()}</td></tr>)}
                {t.rows("facts.rows").map((x, i) => <tr key={i}><th>{t.rich(x.title)}</th><td>{t.rich(x.text)}</td></tr>)}
              </tbody>
            </table>
          </section>
        ),
        how: (
          <section className="section-tight prose">
            <h2>{t.r("how.h2")}</h2>
            {t.rows("how.list").map((x, i) => <Fragment key={i}><h3 style={{ marginTop: 16 }}>{t.rich(x.title)}</h3><p>{t.rich(x.text)}</p></Fragment>)}
          </section>
        ),
        buttons: (
          <section className="section-tight">
            <div className="row">
              <Link className="btn btn-primary" href="/shiny/">{t.s("buttons.b1")}</Link>
              <Link className="btn btn-quiet" href="/tochki/">{t.s("buttons.b2")}</Link>
              <Link className="btn btn-quiet" href="/kontakty/">{t.s("buttons.b3")}</Link>
            </div>
          </section>
        ),
      })}
    </div>
  );
}
