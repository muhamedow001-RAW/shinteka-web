import type { Metadata } from "next";
import Link from "@/components/Link";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { B2BBar, B2BCta, B2BSiblings, MoneyTable, serviceLd } from "../parts";
import { PICKUP_MAX, rub } from "@/lib/b2b";

/** Кластер «пункт выдачи шин» (plans/2026-12-23-b2b-seo). Факты — бриф 07.12; потолок ₽ за шину не писать. */
const PATH = "/partneram/punkt-vydachi/";
const DESC = "Откройте пункт выдачи шин Шинтеки у себя на точке в СПб: доход с каждой выданной шины, новые клиенты на шиномонтаж, ничего не закупаете.";
export const metadata: Metadata = {
  title: fitTitle("Пункт выдачи шин на вашей точке в СПб — доход с каждой шины"),
  description: fitDesc(DESC),
  alternates: { canonical: PATH }, openGraph: og(PATH),
};

const FAQ = [
  { q: "Сколько получает пункт выдачи?", a: `Процент от цены каждой выданной шины: 1% при 0–35 шинах в месяц, 1,25% — при 36–99, 1,5% — при 100 и больше. За комплект из 4 шин средней цены это примерно до ${rub(PICKUP_MAX)}. Подробные условия — в договоре.` },
  { q: "Нужно ли что-то закупать?", a: "Нет. Покупатели заказывают шины у нас, мы привозим их к вам за 1–2 дня, вы выдаёте." },
  { q: "Как получать выплаты?", a: "Деньгами или зачётом в оплату ваших закупок, если вы ещё и продаёте. Сколько выдано, начислено и к выплате — видно в личном кабинете." },
  { q: "Можно ли совмещать с продажей шин?", a: "Да. Можно быть пунктом выдачи и при этом продавать шины своим клиентам без склада." },
];

export default function PunktVydachi() {
  return (
    <>
      <B2BBar current={PATH} />
      <section className="hero">
        <div className="wrap">
          <Crumbs items={[{ name: "Партнёрам", href: "/partneram/" }, { name: "Пункт выдачи шин" }]} />
          <div className="b2b-text">
            <p className="eyebrow">Шинтека для бизнеса · формат 2</p>
            <h1>Пункт выдачи шин на вашей точке</h1>
            <p className="lead">Покупатели Шинтеки забирают заказы у вас. Вы получаете доход с каждой выданной шины и людей, которым прямо сейчас нужен шиномонтаж.</p>
            <div className="row" style={{ marginTop: 16 }}>
              <Link href="/partneram/#zayavka" className="btn btn-primary">Стать пунктом выдачи</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap b2b-text">
        <section className="section-tight">
          <h2>Что даёт пункт выдачи</h2>
          <ul>
            <li>Доход с каждой выданной шины — процент от её цены, растёт с объёмом.</li>
            <li>Новые клиенты: покупатель забирает шины у вас и часто ставит их там же.</li>
            <li>Ничего не закупаете — шины привозим к вам за 1–2 дня.</li>
            <li>Выплата деньгами или зачётом в оплату ваших закупок.</li>
            <li>Всё прозрачно в личном кабинете: сколько выдано, начислено и к выплате.</li>
          </ul>
        </section>

        <section className="section-tight">
          <h2>Доход в рублях</h2>
          <p>Расчёт за один выданный комплект из 4 шин по средней цене в наших заказах. Монтаж, который покупатель закажет у вас, — сверху.</p>
          <MoneyTable kind="pickup" />
        </section>

        <section className="section-tight">
          <h2>Как это работает</h2>
          <ol>
            <li>Покупатель оформляет заказ на сайте и выбирает вашу точку для получения.</li>
            <li>Мы привозим шины к вам за 1–2 дня.</li>
            <li>Вы выдаёте заказ — и предлагаете покупателю шиномонтаж у себя.</li>
            <li>Доход за выданные шины начисляется в личном кабинете — к выплате деньгами или в зачёт закупок.</li>
          </ol>
          <p>Пришёл свой клиент, которому нужны шины? Продайте сами по партнёрской цене (<Link href="/partneram/bez-sklada/">как это работает</Link>) или передайте нам и получите бонус, когда он купит.</p>
        </section>

        <section className="section-tight">
          <h2>Вопросы</h2>
          {FAQ.map((f) => <details key={f.q} className="faq"><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </section>
      </div>

      <div className="wrap">
        <B2BCta text="Оставьте заявку с адресом точки — позвоним и расскажем, как подключиться." />
        <B2BSiblings current={PATH} />
      </div>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
      <JsonLd data={serviceLd("Пункт выдачи шин Шинтеки на точке партнёра", PATH, DESC)} />
    </>
  );
}
