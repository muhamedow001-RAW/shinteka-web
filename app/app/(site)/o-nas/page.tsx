import type { Metadata } from "next";
import { og } from "@/lib/seo";
import Link from "@/components/Link";
import { Crumbs } from "@/components/JsonLd";
import { brandsInStock, catalog, rub } from "@/lib/catalog";
import { setFull } from "@/lib/prices";
import { getActivePoints, getDelivery, getPrices } from "@/lib/store";
import { SITE } from "@/lib/site";

// каталог и точки меняются — пересобираем страницу не реже раза в 5 минут
export const revalidate = 300;

export const metadata: Metadata = {
  title: "О магазине — шины и шиномонтаж в СПб и Ленобласти",
  description: "Шинтека — магазин шин со своими точками шиномонтажа в Санкт-Петербурге и Ленобласти. Шиномонтаж в день покупки, оплата при получении, доставка по СПб и Ленобласти.",
  alternates: { canonical: "/o-nas/" }, openGraph: og("/o-nas/"),
};

/** Страница-справка: каждый факт отдельной строкой и из данных сайта — её удобно цитировать поиску и ИИ-помощникам */
export default async function ONas() {
  const [points, prices, { zones }] = await Promise.all([getActivePoints(), getPrices(), getDelivery()]);
  const tires = catalog();
  const brands = brandsInStock();
  const ship = zones.map((z) => z.price);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "О нас" }]} />
      <section className="section-tight">
        <h1>О Шинтеке</h1>
        <p className="lead">Шинтека — интернет-магазин шин со своими точками шиномонтажа в Санкт-Петербурге и Ленинградской области. Шины ставим в день покупки, оплата при получении.</p>
      </section>

      <section className="section-tight">
        <h2>Коротко о магазине</h2>
        <table className="t">
          <tbody>
            <tr><th>Что продаём</th><td>Шины для легковых автомобилей, кроссоверов и микроавтобусов{tires.length ? <>: сейчас {tires.length.toLocaleString("ru-RU")} позиций, от {rub(Math.min(...tires.map((t) => t.price)))} за шину</> : null}</td></tr>
            {brands.length > 0 && <tr><th>Бренды в наличии</th><td>{brands.map((b, i) => <span key={b.slug}>{i > 0 && ", "}<Link href={`/shiny/${b.slug}/`}>{b.name}</Link></span>)}</td></tr>}
            {points.map((p) => <tr key={p.id}><th>Точка {p.name}</th><td><Link href={`/shinomontazh/${p.slug}/`}>{p.address}</Link> · {p.hours.toLowerCase()}</td></tr>)}
            <tr><th>Шиномонтаж</th><td>R16 — {rub(setFull(prices, "car", 16))} за 4 колеса, живая очередь. <Link href="/shinomontazh/ceny/">Все цены</Link></td></tr>
            <tr><th>Свои шины</th><td>Ставим по той же цене</td></tr>
            <tr><th>Самовывоз</th><td>Бесплатно. Заказ со склада готовим 1–2 дня и привозим на выбранную точку</td></tr>
            {ship.length > 0 && <tr><th>Доставка</th><td>По СПб и ближайшим районам Ленобласти, {rub(Math.min(...ship))}–{rub(Math.max(...ship))} по зоне. <Link href="/dostavka/">Карта зон</Link></td></tr>}
            <tr><th>Оплата</th><td>При получении: на точке или курьеру</td></tr>
            <tr><th>Возврат</th><td>7 дней после получения, если шины не ставили. Заводской брак — замена или возврат денег. <Link href="/garantiya/">Условия</Link></td></tr>
            <tr><th>Телефон</th><td><a href={SITE.phoneHref}>{SITE.phone}</a></td></tr>
          </tbody>
        </table>
      </section>

      <section className="section-tight prose">
        <h2>Как мы работаем</h2>
        <h3 style={{ marginTop: 16 }}>Покупка и монтаж в одном месте</h3>
        <p>На каждой точке выдаём заказы и ставим шины. Приезжайте в часы работы: машины обслуживаем в порядке живой очереди.</p>
        <h3 style={{ marginTop: 16 }}>Цена видна до заказа</h3>
        <p>В карточке и корзине сразу есть сумма «шины + монтаж». Кроссоверам, внедорожникам и минивэнам монтаж дороже — доплату видно до оформления.</p>
        <h3 style={{ marginTop: 16 }}>Статьи с источниками</h3>
        <p>Отвечаем на <Link href="/voprosy/">вопросы о шинах</Link> со ссылками на нормы и данные производителей. <Link href="/redakciya/">Как проверяем факты</Link>.</p>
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
