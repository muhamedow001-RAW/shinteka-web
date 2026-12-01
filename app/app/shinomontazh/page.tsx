import type { Metadata } from "next";
import Link from "next/link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { MOUNTING_PRICE, rub } from "@/lib/catalog";
import { getActivePoints } from "@/lib/store";

export const metadata: Metadata = {
  title: "Шиномонтаж в СПб — цены и адреса",
  description: "Шиномонтаж в Санкт-Петербурге и Янино: цены за комплект R13–R22, монтаж в день покупки, со своими шинами — та же цена. Точки в Санкт-Петербурге и Янино.",
  alternates: { canonical: "/shinomontazh/" },
};

const FAQ = [
  ["Можно поставить шины в день покупки?", "Да. Заказ выдаём и монтируем на каждой нашей точке — приезжайте в часы работы точки, машины обслуживаем в порядке живой очереди."],
  ["Можно ли со своими шинами?", "Да, цена та же. Если шины куплены у нас — монтаж можно оплатить сразу в заказе."],
  ["Нужно ли записываться?", "Нет. Точки работают ежедневно с 9:00 до 20:00, машины обслуживаем в порядке живой очереди."],
  ["Как оплатить?", "При получении, на точке."],
];

export default async function Shinomontazh() {
  const points = await getActivePoints();
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шиномонтаж" }]} />
      <section className="section-tight">
        <h1>Шиномонтаж в Санкт-Петербурге</h1>
        <p className="lead">Цена за комплект из 4 колёс. Ставим в день покупки, со своими шинами — по той же цене.</p>
        <div className="row" style={{ marginTop: 24 }}><Link className="btn btn-primary" href="/tochki/">Адреса и часы работы</Link></div>
      </section>
      <div className="grid-2">
        <div>
          <h2>Цены</h2>
          <table className="t num">
            <thead><tr><th>Диаметр</th><th>Легковой, комплект</th><th>Кроссовер/SUV, комплект</th></tr></thead>
            <tbody>{Object.entries(MOUNTING_PRICE).map(([d, p]) => <tr key={d}><td>R{d}</td><td>{rub(p)}</td><td>{rub(Math.round(p * 1.25 / 10) * 10)}</td></tr>)}</tbody>
          </table>
          <p className="small muted" style={{ marginTop: 8 }}>Низкий профиль и RunFlat — +20%. Цены демо, уточняются.</p>
          <p style={{ marginTop: 8 }}><Link href="/shinomontazh/ceny/">Полный прайс: сборка колёс, переустановка, балансировка →</Link></p>
        </div>
        <div>
          <h2>Точки</h2>
          <div className="stack">{points.map((p) => <div key={p.id} className="card"><Link href={`/shinomontazh/${p.slug}/`}><b>{p.name}</b></Link><div className="small muted">{p.address} · {p.hours}</div></div>)}</div>
        </div>
      </div>
      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </div>
  );
}
