import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/JsonLd";
import ZonesMap from "@/components/ZonesMap";
import { getActivePoints, getDelivery } from "@/lib/store";
import { SITE } from "@/lib/site";

// точки меняются в админке — пересобираем страницу не реже раза в 5 минут
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Доставка шин по СПб и Ленобласти — цена по зонам, самовывоз",
  description: "Доставка шин по Санкт-Петербургу и ближайшим районам Ленобласти по фиксированной цене зоны — посмотрите цену на карте. Самовывоз с точек Юнона, Руставели и Янино, оплата при получении.",
  alternates: { canonical: "/dostavka/" },
};

export default async function Dostavka() {
  const [points, delivery] = await Promise.all([getActivePoints(), getDelivery()]);
  const prices = delivery.zones.map((z) => z.price);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Доставка и оплата" }]} />
      <section className="section-tight">
        <h1>Доставка и оплата</h1>
        <p className="lead">Заказ можно забрать на нашей точке и сразу поставить шины там же, или заказать доставку по {SITE.region}. Платите при получении — после того как увидели шины и год производства.</p>
      </section>

      <section className="section-tight">
        <h2>Самовывоз с точек</h2>
        <p className="muted prose">Когда шины будут на точке, видно в карточке товара: «сегодня» — если они уже там, или дата привоза со склада поставщика. Перед выдачей менеджер подтвердит заказ по телефону.</p>
        <div className="grid-3" style={{ marginTop: 16 }}>
          {points.map((p) => (
            <div key={p.id} className="card stack">
              <h3>{p.name}</h3>
              <span>{p.address}</span>
              <span className="small muted">{p.hours}</span>
              <Link href={`/shinomontazh/${p.slug}/`}>Шиномонтаж на этой точке →</Link>
            </div>
          ))}
        </div>
      </section>

      <section className="section-tight prose">
        <h2>Доставка по СПб и Ленобласти — от {Math.min(...prices).toLocaleString("ru-RU")} ₽</h2>
        <p>Цена фиксированная и зависит только от зоны. Нажмите на карте место доставки — покажем цену. Срок доставки согласует менеджер при подтверждении заказа.</p>
      </section>
      <ZonesMap data={delivery} apiKey={SITE.ymapsKey} />

      <section className="section-tight prose">
        <h2>Оплата</h2>
        <p>Оплата — при получении заказа: на точке или курьеру. Сначала проверяете шины и дату производства (DOT), потом платите. Доступные способы оплаты менеджер назовёт при подтверждении заказа.</p>
        <p>Если берёте шины с монтажом, в корзине сразу видна сумма «шины + монтаж».</p>
      </section>

      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        <details className="faq"><summary>Можно ли сразу поставить шины?</summary><p>Да. Выберите точку самовывоза и добавьте шиномонтаж к заказу — поставим в день покупки. <Link href="/tochki/">Адреса точек</Link>.</p></details>
        <details className="faq"><summary>Как уточнить заказ?</summary><p>Позвоните: <a href={SITE.phoneHref}>{SITE.phone}</a>, или смотрите <Link href="/kontakty/">контакты</Link>.</p></details>
      </section>
    </div>
  );
}
