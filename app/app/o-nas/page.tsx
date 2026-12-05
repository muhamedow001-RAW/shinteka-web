import type { Metadata } from "next";
import { og } from "@/lib/seo";
import Link from "next/link";
import { Crumbs } from "@/components/JsonLd";
import { getActivePoints } from "@/lib/store";
import { SITE } from "@/lib/site";

// точки меняются в админке — пересобираем страницу не реже раза в 5 минут
export const revalidate = 300;

export const metadata: Metadata = {
  title: "О магазине — шины и шиномонтаж в СПб и Ленобласти",
  description: "Шинтека — магазин шин со своими точками шиномонтажа в Санкт-Петербурге и Ленобласти. Шиномонтаж в день покупки, оплата при получении, доставка по СПб и Ленобласти.",
  alternates: { canonical: "/o-nas/" }, openGraph: og("/o-nas/"),
};

export default async function ONas() {
  const points = await getActivePoints();
  const names = points.map((p) => p.name).join(", ");
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "О нас" }]} />
      <section className="section-tight">
        <h1>О Шинтеке</h1>
        <p className="lead">Мы продаём шины и ставим их на своих точках в {SITE.region}{names ? ` (${names})` : ""}. Покупка и монтаж — в одном месте, с понятной ценой и без сюрпризов на кассе.</p>
      </section>

      <section className="section-tight prose">
        <h2>Как мы работаем</h2>
        <h3 style={{ marginTop: 16 }}>Свои точки</h3>
        <p>На каждой точке выдаём заказы и ставим шины — в день покупки. Записаться на монтаж можно онлайн на конкретное время. Со своими шинами монтаж по той же цене.</p>
        <h3 style={{ marginTop: 16 }}>Оплата при получении</h3>
        <p>Платите, когда получаете шины: на точке или курьеру. В корзине сразу видна сумма «шины + монтаж».</p>
        <h3 style={{ marginTop: 16 }}>Доставка</h3>
        <p>Привозим заказы по Санкт-Петербургу и Ленинградской области.</p>
      </section>

      <section className="section-tight">
        <div className="row">
          <Link className="btn btn-primary" href="/shiny/">Подобрать шины</Link>
          <Link className="btn btn-quiet" href="/tochki/">Точки на карте</Link>
          <Link className="btn btn-quiet" href="/kontakty/">Контакты</Link>
        </div>
      </section>
    </div>
  );
}
