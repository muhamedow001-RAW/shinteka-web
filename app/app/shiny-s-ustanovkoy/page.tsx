import type { Metadata } from "next";
import Link from "next/link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { CATALOG, MIN_LANDING, SIZES_LIST, applyFilter, filterPath, rub, sizeLabel } from "@/lib/catalog";
import { MOUNT_DIAMS, mountPrice } from "@/lib/mounting";
import { getActivePoints } from "@/lib/store";

// точки меняются в админке
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Купить шины с установкой в СПб — монтаж в день покупки",
  description: "Шины с установкой в Санкт-Петербурге и Ленобласти: выберите шины и точку, монтаж в день покупки на наших точках, оплата при получении. Цены на монтаж за 4 колеса по диаметрам.",
  alternates: { canonical: "/shiny-s-ustanovkoy/" },
};

// только подтверждённые владельцем факты (docs/texts-audit.md)
const FAQ: [string, string][] = [
  ["Можно поставить шины в тот же день?", "Да, монтаж — в день покупки на нашей точке. Выберите точку в корзине и запишитесь онлайн на удобное время."],
  ["Сколько стоит установка?", "Цена зависит от диаметра и указана за комплект из 4 колёс — таблица на этой странице. В корзине сразу видна сумма «шины + монтаж»."],
  ["Как оплатить?", "При получении, на точке."],
  ["Можно привезти свои шины?", "Да, монтаж своих шин — по той же цене."],
  ["Есть доставка?", "Да, по Санкт-Петербургу и Ленинградской области. Стоимость и срок — при подтверждении заказа."],
];

export default async function TiresWithFitting() {
  const points = await getActivePoints();
  const winterSizes = SIZES_LIST.filter((s) => applyFilter({ season: "winter", width: s.width, profile: s.profile, diameter: s.diameter }).length > 0);
  const diameters = Array.from(new Set(CATALOG.map((t) => t.diameter))).sort((a, b) => a - b).filter((d) => applyFilter({ season: "winter", diameter: d }).length >= MIN_LANDING);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "Шины с установкой" }]} />
      <section className="section-tight">
        <h1>Шины с установкой в Санкт-Петербурге</h1>
        <p className="lead">Покупаете шины на сайте — ставим их в день покупки на нашей точке. Оплата при получении.</p>
        <div className="row" style={{ marginTop: 24 }}>
          <Link className="btn btn-primary" href="/shiny/zimnie/">Выбрать зимние шины</Link>
          <Link className="btn btn-quiet" href="/zapis/">Записаться на монтаж</Link>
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
          <table className="t num">
            <thead><tr><th>Диаметр</th><th>Легковой</th><th>Кроссовер / SUV</th></tr></thead>
            <tbody>{MOUNT_DIAMS.map((d) => <tr key={d}><td>R{d}</td><td>{rub(mountPrice("replace", d))}</td><td>{rub(mountPrice("replace", d, "suv"))}</td></tr>)}</tbody>
          </table>
          <p className="small muted" style={{ marginTop: 8 }}>Цены демо, уточняются. <Link href="/shinomontazh/ceny/">Все услуги и надбавки →</Link></p>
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
        <h2>Зимние шины с установкой: популярные размеры</h2>
        <div className="row">{winterSizes.map((s) => <Link key={s.slug} className="chip" href={`/shiny/zimnie/${s.slug}/`}>{sizeLabel(s)}</Link>)}</div>
        {diameters.length > 0 && <div className="row" style={{ marginTop: 12 }}>{diameters.map((d) => <Link key={d} className="chip" href={filterPath({ season: "winter", diameter: d })}>Зимние R{d}</Link>)}</div>}
      </section>

      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </div>
  );
}
