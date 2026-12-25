import type { Metadata } from "next";
import Link from "@/components/Link";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { B2BBar, B2BCta, B2BSiblings, MoneyTable, serviceLd } from "../parts";
import { SELL_MAX, rub } from "@/lib/b2b";

/** Кластер «шины без склада / под заказ / дропшиппинг шин / шины оптом» (plans/2026-12-23-b2b-seo). Факты — бриф 07.12. */
const PATH = "/partneram/bez-sklada/";
const DESC = "Продавайте шины без склада и вложений: каталог Шинтеки с партнёрской ценой ниже розничной, заказ под клиента, доставка на вашу точку в СПб за 1–2 дня.";
export const metadata: Metadata = {
  title: fitTitle("Продажа шин без склада и вложений — партнёрам в СПб"),
  description: fitDesc(DESC),
  alternates: { canonical: PATH }, openGraph: og(PATH),
};

const FAQ = [
  { q: "Нужно ли покупать шины заранее?", a: "Нет. Вы продаёте шины из нашего каталога и заказываете их, когда клиент уже готов купить. Деньги не замораживаются в остатках." },
  { q: "Кто назначает цену для клиента?", a: "Вы. В кабинете видна ваша партнёрская цена и рекомендованная розничная, цену для клиента ставите сами." },
  { q: "От чего зависит партнёрская цена?", a: `От количества шин за месяц: на 2% ниже розничной при 0–11 шинах, на 3% — при 12–35, на 4% — при 36 и больше. С комплекта из 4 шин средней цены это примерно до ${rub(SELL_MAX)}.` },
  { q: "Куда привозите шины?", a: "На вашу точку, за 1–2 дня после заказа." },
  { q: "Нужно ли ИП или ООО?", a: "Нет, оформлять ИП или ООО для партнёрства не нужно." },
];

export default function BezSklada() {
  return (
    <>
      <B2BBar current={PATH} />
      <section className="hero">
        <div className="wrap">
          <Crumbs items={[{ name: "Партнёрам", href: "/partneram/" }, { name: "Продажа шин без склада" }]} />
          <div className="b2b-text">
            <p className="eyebrow">Шинтека для бизнеса · формат 1</p>
            <h1>Продавайте шины без склада и вложений</h1>
            <p className="lead">Весь наш каталог — ваш ассортимент. Клиент выбрал шины — вы заказываете их по партнёрской цене, мы привозим на вашу точку за 1–2 дня. Ни закупки впрок, ни остатков.</p>
            <div className="row" style={{ marginTop: 16 }}>
              <Link href="/partneram/#zayavka" className="btn btn-primary">Стать партнёром</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap b2b-text">
        <section className="section-tight">
          <h2>Что вы получаете</h2>
          <ul>
            <li>Без склада и замороженных денег — заказываете под клиента.</li>
            <li>Партнёрская цена ниже розничной, а свою цену для клиента назначаете вы.</li>
            <li>Доставка на вашу точку за 1–2 дня.</li>
            <li>Три уровня условий: чем больше шин за месяц, тем ниже цена. Пересчёт раз в месяц.</li>
            <li>Личный кабинет: каталог с вашими ценами, статусы заказов, ваш уровень и выгода.</li>
          </ul>
        </section>

        <section className="section-tight">
          <h2>Ваша выгода в рублях</h2>
          <p>Проценты небольшие, а с каждого комплекта набегает заметная сумма. Ниже — расчёт для комплекта из 4 шин по средней цене в наших заказах.</p>
          <MoneyTable kind="sell" />
        </section>

        <section className="section-tight">
          <h2>Как это работает</h2>
          <ol>
            <li>Клиент пришёл к вам за шинами — вы подбираете размер в нашем каталоге в личном кабинете.</li>
            <li>Видите свою партнёрскую цену и рекомендованную розничную, назначаете клиенту свою цену.</li>
            <li>Оформляете заказ в кабинете — мы привозим шины на вашу точку за 1–2 дня.</li>
            <li>Отдаёте шины клиенту и при желании ставите их: ваш заработок — разница в цене и услуга монтажа.</li>
            <li>В кабинете видно заказы и статусы, ваш уровень, сколько шин осталось до следующего и выгоду за месяц.</li>
          </ol>
        </section>

        <section className="section-tight">
          <h2>Вопросы</h2>
          {FAQ.map((f) => <details key={f.q} className="faq"><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </section>
      </div>

      <div className="wrap">
        <B2BCta text="Оставьте заявку — позвоним, ответим на вопросы и откроем доступ к каталогу с вашими ценами." />
        <B2BSiblings current={PATH} />
      </div>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
      <JsonLd data={serviceLd("Продажа шин без склада для партнёров в СПб", PATH, DESC)} />
    </>
  );
}
