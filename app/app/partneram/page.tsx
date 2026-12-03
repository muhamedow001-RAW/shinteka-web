import type { Metadata } from "next";
import Link from "next/link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { SITE } from "@/lib/site";
import PartnerForm from "./PartnerForm";

export const metadata: Metadata = {
  title: "Партнёрам: шины для шиномонтажей, мастеров и магазинов",
  description: "Партнёрская программа Шинтеки для шиномонтажей, мастеров и продавцов шин: специальные цены, онлайн-панель ваших точек, заказ из неё с доставкой за 1–2 дня.",
  alternates: { canonical: "/partneram/" },
};

const WHO = [
  { t: "Владельцам шиномонтажей", d: "Клиент приехал на монтаж без шин — подберите и закажите ему комплект прямо из панели. Шины приедут за 1–2 дня, монтаж и продажа останутся у вас." },
  { t: "Мастерам шиномонтажа", d: "Подбирайте шины своим клиентам по партнёрским ценам. Продаёте по своей цене — разница ваш заработок." },
  { t: "Магазинам и продавцам шин", d: "Расширьте ассортимент без лишних закупок: заказывайте нужные размеры под спрос, когда они нужны покупателю." },
];

const GET = [
  { t: "Специальные цены", d: "Отдельные условия для партнёров — ниже розничных цен сайта. Размер скидки зависит от формата работы и объёма, обсуждаем при подключении." },
  { t: "Онлайн-панель", d: "Личный кабинет с данными ваших точек: заказы, их статусы и история по каждой точке в одном месте." },
  { t: "Заказ прямо из панели", d: "Каталог с партнёрскими ценами и наличием — выбрали размер, оформили заказ в пару кликов, без звонков и переписки." },
  { t: "Доставка за 1–2 дня", d: "Привозим заказ на вашу точку. Регулярные заказы — без ожидания поставок и без своего большого склада." },
];

const FAQ = [
  { q: "Кому подходит партнёрство?", a: "Владельцам шиномонтажных точек, мастерам шиномонтажа и магазинам или продавцам шин." },
  { q: "Как начать работать?", a: "Оставьте заявку на этой странице. Мы позвоним, расскажем условия и цены для вашего формата и откроем доступ к онлайн-панели." },
  { q: "Как быстро приезжает заказ?", a: "За 1–2 дня после оформления в панели." },
];

export default function Partneram() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <Crumbs items={[{ name: "Партнёрам" }]} />
          <div className="partner-hero">
            <div>
              <p className="eyebrow">Для бизнеса · B2B</p>
              <h1>Шины для шиномонтажей, мастеров и магазинов на партнёрских условиях</h1>
              <p className="lead">Специальные цены, онлайн-панель с данными ваших точек и заказ шин прямо из неё с доставкой за 1–2 дня. Вы продаёте клиенту — мы обеспечиваем шинами.</p>
              <div className="row" style={{ marginTop: 16 }}>
                <a href="#zayavka" className="btn btn-primary">Стать партнёром</a>
                <a href={SITE.phoneHref} className="btn btn-quiet">{SITE.phone}</a>
              </div>
            </div>
            <aside className="hero-side" aria-label="Коротко о партнёрстве">
              <b>Как это работает</b>
              <ol className="partner-flow">
                <li>Клиенту нужны шины</li>
                <li>Вы заказываете в панели по партнёрской цене</li>
                <li>Через 1–2 дня шины у вас на точке</li>
                <li>Продаёте и монтируете — заработок ваш</li>
              </ol>
            </aside>
          </div>
        </div>
      </section>

      <div className="wrap">
        <section className="section-tight">
          <h2>Для кого</h2>
          <div className="partner-cards">
            {WHO.map((x) => <div key={x.t}><b>{x.t}</b><p className="small">{x.d}</p></div>)}
          </div>
        </section>

        <section className="section-tight">
          <h2>Что получает партнёр</h2>
          <div className="usp">{GET.map((x) => <div key={x.t}><b>{x.t}</b><span>{x.d}</span></div>)}</div>
        </section>

        <section className="section-tight">
          <h2>Как зарабатывать</h2>
          <div className="grid-2 partner-earn">
            <p>Вы покупаете шины по партнёрской цене и продаёте клиенту по своей. Разница — ваш доход, а монтаж, балансировка и хранение остаются вашими услугами.</p>
            <p>Шины меняют дважды в год — клиенты возвращаются каждый сезон. С панелью заказы становятся регулярными: видно, что и на какую точку заказывали, повторить заказ просто.</p>
          </div>
        </section>

        <section className="section-tight">
          <h2>Как подключиться</h2>
          <ol className="steps">
            <li><b>Заявка</b><span className="small muted">Форма ниже — пара минут.</span></li>
            <li><b>Звонок и условия</b><span className="small muted">Расскажем цены и условия для вашего формата.</span></li>
            <li><b>Доступ к панели</b><span className="small muted">Заводим ваши точки — и можно заказывать.</span></li>
          </ol>
        </section>

        <section className="section-tight" id="zayavka">
          <h2>Заявка на партнёрство</h2>
          <PartnerForm />
        </section>

        <section className="section-tight">
          <h2>Частые вопросы</h2>
          {FAQ.map((f) => <details key={f.q} className="faq"><summary>{f.q}</summary><p>{f.a}</p></details>)}
          <p className="small muted" style={{ marginTop: 12 }}>Покупаете шины для себя? Вам в <Link href="/shiny/">каталог</Link>.</p>
        </section>
      </div>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
    </>
  );
}
