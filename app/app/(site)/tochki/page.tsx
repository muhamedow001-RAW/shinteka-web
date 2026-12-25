import type { Metadata } from "next";
import { og } from "@/lib/seo";
import Link from "@/components/Link";
import YandexMap from "@/components/YandexMap";
import { Crumbs } from "@/components/JsonLd";
import { getActivePoints } from "@/lib/store";
import { SITE, ymapsUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Точки шиномонтажа и выдачи шин на карте — СПб и Янино",
  description: "Точки Шинтеки в Санкт-Петербурге и Янино на карте: шиномонтаж и выдача заказов ежедневно с 9:00 до 20:00, живая очередь. Адреса, маршрут, цены.",
  alternates: { canonical: "/tochki/" }, openGraph: og("/tochki/"),
};

export default async function Tochki() {
  const points = await getActivePoints();
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Точки на карте" }]} />
      <section className="section-tight">
        <h1>Наши точки на карте</h1>
        <p className="lead">На каждой точке — выдача заказов и шиномонтаж. Работаем ежедневно, машины обслуживаем в порядке живой очереди.</p>
      </section>
      <YandexMap apiKey={SITE.ymapsKey} points={points.map((p) => ({ ...p, href: `/shinomontazh/${p.slug}/` }))} height={480} />
      <div className="grid-3" style={{ marginTop: 24 }}>
        {points.map((p) => (
          <div key={p.id} className="card stack">
            <h2 className="h3">{p.name}</h2>
            <span>{p.address}</span>
            <span className="small muted">{p.hours}</span>
            <div className="row">
              <Link className="btn btn-quiet btn-sm" href={`/shinomontazh/${p.slug}/`}>Страница точки</Link>
              <a className="btn btn-quiet btn-sm" href={ymapsUrl(p.address)} target="_blank" rel="noopener">Яндекс Карты</a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
