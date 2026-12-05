import type { Metadata } from "next";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import CallButton from "@/components/CallButton";
import Link from "next/link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import PartnerForm from "./PartnerForm";

export const metadata: Metadata = {
  title: fitTitle("Партнёрам: шины до 17% ниже розницы для шиномонтажей и магазинов"),
  description: fitDesc("Партнёрская программа Шинтеки для шиномонтажей, мастеров и продавцов шин: цены до 17% ниже розничных, онлайн-панель, заказ от 1–2 комплектов, доставка за 1–2 дня."),
  alternates: { canonical: "/partneram/" }, openGraph: og("/partneram/"),
};

const WHO = [
  { t: "Владельцам шиномонтажей", d: "Клиент приехал без шин — закажите ему комплект и заработайте не только на монтаже." },
  { t: "Мастерам шиномонтажа", d: "Продавайте шины своим клиентам по своей цене — разница ваша." },
  { t: "Магазинам и продавцам шин", d: "Больше размеров для покупателей — без закупок на склад." },
];

/** Сильные стороны — рычаги решения, без внутренней кухни (владелец 03.12) */
const GET = [
  { t: "До 17% ниже розницы", d: "Чем больше и регулярнее заказы, тем лучше условия." },
  { t: "Регулярные доставки на вашу точку", d: "Заказ приезжает за 1–2 дня — большой склад не нужен." },
  { t: "Заказ в пару кликов", d: "Каталог с вашими ценами и наличием, без звонков и переписки." },
  { t: "Все точки в одном кабинете", d: "Заказы и история по каждой точке — в одном месте." },
  { t: "Старт с 1–2 комплектов", d: "Попробуйте без больших закупок." },
  { t: "Без ИП и ООО", d: "Работать с нами может и частный мастер." },
];

const FAQ = [
  { q: "Кому подходит партнёрство?", a: "Владельцам шиномонтажных точек, мастерам шиномонтажа и магазинам или продавцам шин." },
  { q: "Как начать работать?", a: "Оставьте заявку на этой странице. Мы позвоним, расскажем условия и цены для вашего формата и откроем доступ к онлайн-панели." },
  { q: "Как быстро приезжает заказ?", a: "За 1–2 дня после оформления в панели: в наши пункты выдачи, а при регулярных заказах — сразу на ваш адрес." },
  { q: "Какая скидка у партнёра?", a: "До 17% от розничной цены. Точные условия у каждого партнёра свои и зависят от объёма и регулярности закупок." },
  { q: "Какой минимальный заказ?", a: "1–2 комплекта." },
  { q: "Нужно ли ИП или ООО?", a: "Нет, оформлять ИП или ООО для партнёрства не нужно." },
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
              <h1>Шины для вашего бизнеса — до 17% ниже розницы</h1>
              <p className="lead">Для шиномонтажей, мастеров и магазинов: заказывайте шины в своём кабинете и получайте их за 1–2 дня. Вы продаёте клиенту — мы обеспечиваем шинами.</p>
              <ul className="partner-stats" aria-label="Коротко об условиях">
                <li><b>до 17%</b><span>ниже розницы</span></li>
                <li><b>1–2 дня</b><span>доставка</span></li>
                <li><b>от 1–2</b><span>комплектов</span></li>
                <li><b>без ИП</b><span>и ООО</span></li>
              </ul>
              <div className="row" style={{ marginTop: 16 }}>
                <a href="#zayavka" className="btn btn-primary">Стать партнёром</a>
                <CallButton />
              </div>
            </div>
            <aside className="hero-side" aria-label="Коротко о партнёрстве">
              <b>Как это работает</b>
              <ol className="partner-flow">
                <li>Клиенту нужны шины</li>
                <li>Вы заказываете в кабинете по партнёрской цене</li>
                <li>Через 1–2 дня шины у вас</li>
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
          <h2>Почему с нами выгодно</h2>
          <div className="partner-levers">{GET.map((x) => <div key={x.t}><b>{x.t}</b><span>{x.d}</span></div>)}</div>
        </section>

        <section className="section-tight">
          <h2>Как зарабатывать</h2>
          <div className="grid-2 partner-earn">
            <p><b>Разница в цене — ваша.</b> Покупаете по партнёрской цене, продаёте по своей, а монтаж остаётся вашей услугой.</p>
            <p><b>Клиенты возвращаются каждый сезон.</b> Шины меняют дважды в год — с кабинетом повторить заказ на любую точку просто.</p>
          </div>
        </section>

        <section className="section-tight">
          <h2>Как подключиться</h2>
          <ol className="steps">
            <li><b>Заявка</b><span className="small muted">Форма ниже — пара минут.</span></li>
            <li><b>Звонок</b><span className="small muted">Подберём условия под ваш объём.</span></li>
            <li><b>Первый заказ</b><span className="small muted">Открываем кабинет — заказывайте.</span></li>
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
