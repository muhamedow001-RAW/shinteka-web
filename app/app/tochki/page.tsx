import type { Metadata } from "next";
import Link from "next/link";
import YandexMap from "@/components/YandexMap";
import { Crumbs } from "@/components/JsonLd";
import { getActivePoints } from "@/lib/store";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Точки шиномонтажа и выдачи шин на карте — СПб и Янино",
  description: "Адреса точек Шинтеки в Санкт-Петербурге и Ленобласти на карте: шиномонтаж, выдача заказов, часы работы и запись онлайн.",
  alternates: { canonical: "/tochki/" },
};

export default async function Tochki() {
  const points = await getActivePoints();
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Точки на карте" }]} />
      <section className="section-tight">
        <h1>Наши точки на карте</h1>
        <p className="lead">На каждой точке — выдача заказов и шиномонтаж. Выберите ближайшую и запишитесь на удобное время.</p>
      </section>
      <YandexMap apiKey={SITE.ymapsKey} points={points.map((p) => ({ ...p, href: `/shinomontazh/${p.slug}/` }))} height={480} />
      <div className="grid-3" style={{ marginTop: 24 }}>
        {points.map((p) => (
          <div key={p.id} className="card stack">
            <h3>{p.name}</h3>
            <span>{p.address}</span>
            <span className="small muted">{p.hours}</span>
            <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}>{p.phone}</a>
            <div className="row">
              <Link className="btn btn-primary btn-sm" href={`/zapis/?point=${p.slug}`}>Записаться</Link>
              <Link className="btn btn-quiet btn-sm" href={`/shinomontazh/${p.slug}/`}>Подробнее</Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
