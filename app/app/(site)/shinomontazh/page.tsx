import { NEAR } from "@/lib/near";
import type { Metadata } from "next";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import PriceSetTable from "@/components/PriceSetTable";
import { rub } from "@/lib/catalog";
import { setFull } from "@/lib/prices";
import { getActivePoints, getPrices } from "@/lib/store";

const plural = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? "адрес" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "адреса" : "адресов");

export async function generateMetadata(): Promise<Metadata> {
  const [points, p] = await Promise.all([getActivePoints(), getPrices()]);
  return {
    title: fitTitle(`Шиномонтаж в СПб — от ${rub(Math.min(...p.mount[0].total1) * 4)} за 4 колеса, ${points.length} ${plural(points.length)}`),
    description: fitDesc(`Шиномонтаж в Санкт-Петербурге и Янино: R16 — ${rub(setFull(p, "car", 16))} за 4 колеса, со своими шинами цена та же. Ежедневно 9:00–20:00, живая очередь.`),
    alternates: { canonical: "/shinomontazh/" }, openGraph: og("/shinomontazh/"),
  };
}

const FAQ = [
  ["Можно поставить шины в день покупки?", "Да. Заказ выдаём и монтируем на каждой нашей точке — приезжайте в часы работы точки, машины обслуживаем в порядке живой очереди."],
  ["Можно ли со своими шинами?", "Да, цена та же. Если шины куплены у нас — монтаж можно оплатить сразу в заказе."],
  ["Нужно ли записываться?", "Нет. Точки работают ежедневно с 9:00 до 20:00, машины обслуживаем в порядке живой очереди."],
  ["Как оплатить?", "При получении, на точке."],
];

export default async function Shinomontazh() {
  const [points, prices] = await Promise.all([getActivePoints(), getPrices()]);
  const extra = (name: string) => prices.extras.find((x) => x.name === name)?.price;
  const puncture = ([["жгут без снятия колеса", "Установка жгута без снятия колеса"], ["грибок", "Установка грибка"], ["заплатка", "Установка заплатки"]] as const)
    .map(([label, name]) => [label, extra(name)] as const).filter(([, v]) => v).map(([label, v]) => `${label} — ${v} ₽`);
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
          <h2>Цены за комплект</h2>
          <p className="small muted">Полный шиномонтаж, 4 колеса.</p>
          <PriceSetTable prices={prices} />
          <p style={{ marginTop: 8 }}><Link href="/shinomontazh/ceny/">Калькулятор, цены по операциям, хранение →</Link></p>
        </div>
        <div>
          <h2>Точки</h2>
          <div className="stack">{points.map((p) => <div key={p.id} className="card"><Link href={`/shinomontazh/${p.slug}/`}><b>{p.name}</b></Link><div className="small muted">{p.address} · {p.hours}</div>{NEAR[p.id] && <div className="small muted">{NEAR[p.id].title}</div>}</div>)}</div>
        </div>
      </div>
      <section className="section-tight prose">
        <h2>Что входит в полный шиномонтаж</h2>
        <p>Снятие и установка колеса, замена шины на диске, балансировка и мойка колеса. Цена зависит от диаметра и профиля шины.</p>
        <h2>Ремонт дисков и проколов</h2>
        <p>Правка литых дисков — от {rub(Math.min(...prices.rimsCast.from))}, стальных — от {rub(prices.rimsSteelFrom)}. <Link href="/shinomontazh/remont-diskov/">Цены на ремонт дисков →</Link></p>
        {puncture.length > 0 && <p>Прокол: {puncture.join(", ")}. <Link href="/shinomontazh/remont-shin/">Цены на ремонт шин →</Link></p>}
      </section>
      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </div>
  );
}
