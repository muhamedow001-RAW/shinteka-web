import type { Metadata } from "next";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { offerSeason } from "@/lib/season";
import { SEASON_NAME, catalog, MIN_LANDING, popularSizes, applyFilter, filterPath, sizeLabel } from "@/lib/catalog";
import PriceSetTable from "@/components/PriceSetTable";
import { getActivePoints, getPrices } from "@/lib/store";

// точки меняются в админке
export const revalidate = 300;

export const metadata: Metadata = {
  title: fitTitle("Купить шины с установкой в СПб — монтаж в день покупки"),
  description: fitDesc("Шины с установкой в Санкт-Петербурге и Ленобласти: выберите шины и точку, монтаж в день покупки на наших точках, оплата при получении. Цены на монтаж за 4 колеса по диаметрам."),
  alternates: { canonical: "/shiny-s-ustanovkoy/" }, openGraph: og("/shiny-s-ustanovkoy/"),
};

// только подтверждённые владельцем факты (docs/texts-audit.md)
const FAQ: [string, string][] = [
  ["Можно поставить шины в тот же день?", "Да, монтаж — в день покупки на нашей точке. Выберите точку в корзине и приезжайте в часы работы — обслуживаем в порядке живой очереди."],
  ["Сколько стоит установка?", "Цена зависит от диаметра и указана за комплект из 4 колёс — таблица на этой странице. В корзине сразу видна сумма «шины + монтаж»."],
  ["Как оплатить?", "При получении, на точке."],
  ["Можно привезти свои шины?", "Да, монтаж своих шин — по той же цене."],
  ["Есть доставка?", "Да, по Санкт-Петербургу и Ленинградской области. Стоимость и срок — при подтверждении заказа."],
];

export default async function TiresWithFitting() {
  const [points, prices] = await Promise.all([getActivePoints(), getPrices()]);
  const season = offerSeason(catalog()); // с марта — летние, с сентября — зимние
  const name = SEASON_NAME[season];
  const sizes = popularSizes(season).slice(0, 16);
  const diameters = Array.from(new Set(catalog().map((t) => t.diameter))).sort((a, b) => a - b).filter((d) => applyFilter({ season, diameter: d }).length >= MIN_LANDING);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "Шины с установкой" }]} />
      <section className="section-tight">
        <h1>Шины с установкой в Санкт-Петербурге</h1>
        <p className="lead">Покупаете шины на сайте — ставим их в день покупки на нашей точке. Оплата при получении.</p>
        <div className="row" style={{ marginTop: 24 }}>
          <Link className="btn btn-primary" href={filterPath({ season })}>Выбрать {name.many.toLowerCase()} шины</Link>
          <Link className="btn btn-quiet" href="/tochki/">Адреса точек</Link>
        </div>
      </section>

      <section className="section-tight">
        <h2>Как это работает</h2>
        <ol className="steps">
          <li><b>Выберите шины</b><span className="muted">по размеру — он написан на боковине, например 205/55 R16.</span></li>
          <li><b>В корзине выберите точку и монтаж</b><span className="muted">сумма «шины + монтаж» видна сразу.</span></li>
          <li><b>Приезжайте на точку</b><span className="muted">выдадим заказ и поставим шины в день покупки.</span></li>
        </ol>
      </section>

      <section className="section-tight grid-2">
        <div>
          <h2>Цена установки за 4 колеса</h2>
          <PriceSetTable prices={prices} />
          <p className="small muted" style={{ marginTop: 8 }}><Link href="/shinomontazh/ceny/">Калькулятор и все услуги →</Link></p>
        </div>
        <div>
          <h2>Где поставить</h2>
          <ul className="stack" style={{ listStyle: "none" }}>
            {points.map((p) => <li key={p.id} className="card"><Link href={`/shinomontazh/${p.slug}/`}><b>{p.name}</b></Link><div className="small muted">{p.address}{p.hours ? ` · ${p.hours}` : ""}</div></li>)}
          </ul>
          <p style={{ marginTop: 12 }}><Link href="/tochki/">Точки на карте →</Link></p>
        </div>
      </section>

      <section className="section-tight">
        <h2>{name.many} шины с установкой: популярные размеры</h2>
        <div className="row">{sizes.map((s) => <Link key={s.slug} className="chip" href={`/shiny/${name.slug}/${s.slug}/`}>{sizeLabel(s)}</Link>)}</div>
        {diameters.length > 0 && <div className="row" style={{ marginTop: 12 }}>{diameters.map((d) => <Link key={d} className="chip" href={filterPath({ season, diameter: d })}>{name.many} R{d}</Link>)}</div>}
      </section>

      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </div>
  );
}
