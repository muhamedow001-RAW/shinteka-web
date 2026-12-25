import type { Metadata } from "next";
import Link from "@/components/Link";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { B2BBar, B2BCta, B2BSiblings, MoneyTable, serviceLd } from "../parts";
import { SELL_MAX, rub } from "@/lib/b2b";

/** Кластер «шины для шиномонтажа / для СТО / поставщик шин для шиномонтажа» (plans/2026-12-23-b2b-seo). Факты — бриф 07.12. */
const PATH = "/partneram/shinomontazham/";
const DESC = "Шины для шиномонтажей и СТО в СПб: заказ под клиента без склада, доставка на вашу точку за 1–2 дня, партнёрская цена ниже розничной, монтаж остаётся у вас.";
export const metadata: Metadata = {
  title: fitTitle("Шины для шиномонтажа и СТО в СПб — поставщик без склада"),
  description: fitDesc(DESC),
  alternates: { canonical: PATH }, openGraph: og(PATH),
};

const FAQ = [
  { q: "Нужно ли держать шины на складе?", a: "Нет. Вы заказываете шины под конкретного клиента в личном кабинете, мы привозим их на вашу точку за 1–2 дня." },
  { q: "Кто ставит шины клиенту?", a: "Вы. Монтаж остаётся вашей услугой, а клиент — вашим клиентом." },
  { q: "Какая у шиномонтажа цена на шины?", a: `Партнёрская: на 2–4% ниже розничной, в зависимости от того, сколько шин вы берёте за месяц. С комплекта из 4 шин средней цены это примерно до ${rub(SELL_MAX)}.` },
  { q: "Нет времени подбирать шины — что делать?", a: "Передайте клиента нам кнопкой в кабинете: мы подберём и продадим шины, а за купившего клиента начислим бонус. Шины можем привезти к вам — тогда монтаж тоже ваш." },
];

export default function Shinomontazham() {
  return (
    <>
      <B2BBar current={PATH} />
      <section className="hero">
        <div className="wrap">
          <Crumbs items={[{ name: "Партнёрам", href: "/partneram/" }, { name: "Шиномонтажам и СТО" }]} />
          <div className="b2b-text">
            <p className="eyebrow">Шинтека для бизнеса</p>
            <h1>Шины для шиномонтажей и СТО в Санкт-Петербурге</h1>
            <p className="lead">Клиент приехал на шиномонтаж, а нужных шин нет. Вместо «приезжайте в другой раз» — подберите шины в нашем каталоге: через 1–2 дня они у вас на точке, а монтаж остаётся за вами.</p>
            <div className="row" style={{ marginTop: 16 }}>
              <Link href="/partneram/#zayavka" className="btn btn-primary">Стать партнёром</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap b2b-text">
        <section className="section-tight">
          <h2>Почему шиномонтажу выгодно работать с Шинтекой</h2>
          <ul>
            <li><b>Не теряете клиента.</b> Шины, которых нет у вас, заказываете у нас — клиент возвращается к вам на монтаж.</li>
            <li><b>Без склада.</b> Не нужно закупать шины впрок и держать деньги в остатках: заказ под конкретного клиента.</li>
            <li><b>Быстро.</b> Привозим шины на вашу точку за 1–2 дня.</li>
            <li><b>Ваша цена.</b> Вы видите партнёрскую и рекомендованную розничную цену и сами назначаете цену клиенту.</li>
            <li><b>Всё в одном кабинете.</b> Каталог с вашими ценами, заказы и статусы, уровень и выгода за месяц.</li>
          </ul>
        </section>

        <section className="section-tight">
          <h2>Как это выглядит на практике</h2>
          <ol>
            <li>Клиенту нужны шины — вы подбираете размер в каталоге в личном кабинете.</li>
            <li>Смотрите свою партнёрскую цену, называете клиенту свою.</li>
            <li>Оформляете заказ в кабинете — мы везём шины на вашу точку.</li>
            <li>Через 1–2 дня шины у вас: ставите их клиенту и зарабатываете на разнице в цене и на монтаже.</li>
          </ol>
        </section>

        <section className="section-tight">
          <h2>Сколько можно сэкономить на закупке</h2>
          <p>Партнёрская цена ниже розничной, и чем больше шин за месяц, тем она ниже. Уровень пересчитывается раз в месяц.</p>
          <MoneyTable kind="sell" />
        </section>

        <section className="section-tight">
          <h2>Ещё два способа заработать</h2>
          <p><b>Пункт выдачи.</b> Наши покупатели могут забирать заказы у вас на точке — вы получаете доход с каждой выданной шины, а покупатель часто ставит шины там же. <Link href="/partneram/punkt-vydachi/">Подробнее о пункте выдачи</Link>.</p>
          <p><b>Передача клиентов.</b> Нет времени подбирать — передайте клиента нам кнопкой в кабинете и получите бонус, когда он купит.</p>
          <p className="small muted">На одного клиента — одно из двух: продаёте сами или передаёте нам за бонус.</p>
        </section>

        <section className="section-tight">
          <h2>Вопросы шиномонтажей</h2>
          {FAQ.map((f) => <details key={f.q} className="faq"><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </section>
      </div>

      <div className="wrap">
        <B2BCta text="Оставьте заявку: позвоним, расскажем условия и откроем личный кабинет. ИП или ООО не нужны." />
        <B2BSiblings current={PATH} />
      </div>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
      <JsonLd data={serviceLd("Шины для шиномонтажей и СТО в СПб", PATH, DESC)} />
    </>
  );
}
