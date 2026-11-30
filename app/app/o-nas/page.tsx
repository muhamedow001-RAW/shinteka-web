import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/JsonLd";
import { getActivePoints } from "@/lib/store";
import { SITE } from "@/lib/site";

// точки меняются в админке — пересобираем страницу не реже раза в 5 минут
export const revalidate = 300;

export const metadata: Metadata = {
  title: "О магазине — шины и шиномонтаж в СПб и Ленобласти",
  description: "Шинтека — магазин шин со своими точками шиномонтажа в Санкт-Петербурге и Ленобласти. Год производства до оплаты, итог с монтажом без доплат.",
  alternates: { canonical: "/o-nas/" },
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
        <h3 style={{ marginTop: 16 }}>Год производства — до оплаты</h3>
        <p>Дата производства (DOT) указана в карточке каждой шины. Если в заказ приходит партия другого года — сообщаем до оплаты, а не на выдаче.</p>
        <h3 style={{ marginTop: 16 }}>Итог без доплат</h3>
        <p>В корзине сразу видна сумма «шины + монтаж». Балансировка и ниппели входят в цену монтажа — на месте сумма не растёт.</p>
        <h3 style={{ marginTop: 16 }}>Свои точки</h3>
        <p>Заказ выдаём и монтируем на своих точках, записаться можно онлайн на конкретное время. Наличие показываем по каждой точке и честно пишем дату, если шины едут со склада поставщика.</p>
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
