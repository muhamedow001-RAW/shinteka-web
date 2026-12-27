import CallButton from "@/components/CallButton";
import CallbackButton from "@/components/CallbackButton";
import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { B2B_VARS, PICKUP_MAX, SELL_MAX, rub } from "@/lib/b2b";
import { pageMeta, pageTexts } from "@/lib/texts/render";
import PartnerForm from "./PartnerForm";
import { B2BBar, MoneyTable, serviceLd } from "./parts";

/**
 * «Шинтека для бизнеса» — одностраничник B2B с входом в кабинет партнёра (владелец 23.12).
 * Тексты и цифры — бриф владельца 07.12 (claude-workspace/projects/tires-sync/plans/2026-12-07-b2b-site-brief.md):
 * скидка 2/3/4 %, процент за выдачу 1/1,25/1,5 %, доставка на точку 1–2 дня; ИП/ООО не нужно (03.12).
 * Проценты — мелко, крупно — ₽ с комплекта от средней цены шины (lib/b2b.ts, владелец 23.12).
 * Не писать: наш заработок, потолок ₽ за выданную шину, сумму бонуса за переданного клиента.
 * Тексты — lib/texts/pages/business.ts, правятся в админке «Страницы и тексты».
 * SEO (plans/2026-12-23-b2b-seo/plan.md): ядро «шины оптом (спб)», «поставщики шин», «шины для шиномонтажа».
 */
export const generateMetadata = () => pageMeta("partneram", "/partneram/", B2B_VARS);

/** Форматы: id — якорь на странице, more — подробная страница */
const FORMATS = [
  { b: "f1", id: "prodavat", money: "sell", more: "/partneram/bez-sklada/" },
  { b: "f2", id: "punkt-vydachi", money: "pickup", more: "/partneram/punkt-vydachi/" },
  { b: "f3", id: "peredat-klienta", money: null, more: "" },
] as const;
const FOR = [{ n: 1, href: "/partneram/shinomontazham/" }, { n: 2, href: "/partneram/bez-sklada/" }, { n: 3, href: "/partneram/punkt-vydachi/" }] as const;

export default async function Partneram() {
  const t = await pageTexts("partneram", B2B_VARS);
  const formats = FORMATS.filter((f) => t.on(f.b));
  return (
    <>
      <B2BBar current="/partneram/" />
      <section className="hero">
        <div className="wrap">
          <Crumbs items={[{ name: "Партнёрам" }]} />
          <div className="partner-hero">
            <div>
              <h1>{t.r("hero.h1")}</h1>
              {t.p("hero.lead", { className: "lead" })}
              <ul className="partner-stats" aria-label="Коротко об условиях">
                <li><b>≈ {rub(SELL_MAX)}</b><span>{t.r("hero.s1")}</span><span className="b2b-stat-note">{t.r("hero.s1n")}</span></li>
                <li><b>≈ {rub(PICKUP_MAX)}</b><span>{t.r("hero.s2")}</span><span className="b2b-stat-note">{t.r("hero.s2n")}</span></li>
                <li><b>{t.r("hero.s3")}</b><span>{t.r("hero.s3n")}</span></li>
                <li><b>{t.r("hero.s4")}</b><span>{t.r("hero.s4n")}</span></li>
              </ul>
              <div className="row" style={{ marginTop: 16, alignItems: "center" }}>
                <a href="#zayavka" className="btn btn-primary">{t.s("hero.btn")}</a>
                <CallButton />
                <CallbackButton />
              </div>
            </div>
            {formats.length > 0 && <aside className="hero-side" aria-label="Форматы партнёрства">
              <b>{t.r("hero.side")}</b>
              <ol className="partner-flow">
                {formats.map((f) => <li key={f.id}><a href={`#${f.id}`} className="pf-jump">{t.s(`${f.b}.h2`)}</a></li>)}
              </ol>
              <span className="small" style={{ color: "#CBD2D9" }}>{t.r("hero.sideNote")}</span>
            </aside>}
          </div>
        </div>
      </section>

      <div className="wrap">
        {t.on("for") && <section className="section-tight">
          <h2>{t.r("for.h2")}</h2>
          <ul className="b2b-for">
            {FOR.map((f) => <li key={f.href}><b>{t.r(`for.t${f.n}`)}</b><span>{t.r(`for.x${f.n}`)}</span><Link href={f.href}>{t.s(`for.l${f.n}`)}</Link></li>)}
          </ul>
        </section>}

        {formats.map((f, i) => (
          <section key={f.id} id={f.id} className="section-tight pf">
            <p className="eyebrow">Формат {i + 1}</p>
            <h2>{t.r(`${f.b}.h2`)}</h2>
            {t.p(`${f.b}.lead`, { className: "lead pf-lead" })}
            <ul className="pf-benefits">{t.li(`${f.b}.benefits`)}</ul>
            {f.money && <MoneyTable kind={f.money} />}
            <details className="pf-more">
              <summary>Как это работает</summary>
              <ol className="pf-steps">{t.li(`${f.b}.steps`)}</ol>
              {t.p(`${f.b}.note`, { className: "small muted" })}
            </details>
            {f.more && t.s(`${f.b}.more`) && <p><Link href={f.more}>{t.s(`${f.b}.more`)}</Link></p>}
          </section>
        ))}

        {t.on("cabinet") && <section className="section-tight">
          <h2>{t.r("cabinet.h2")}</h2>
          <ul className="b2b-cab-list">{t.li("cabinet.list")}</ul>
        </section>}

        <section className="section-tight" id="zayavka">
          <h2>{t.r("form.h2")}</h2>
          {t.p("form.text", { className: "muted", style: { marginTop: -8, marginBottom: 16 } })}
          <PartnerForm t={t.all()} />
        </section>

        {t.on("faq") && <section className="section-tight">
          <h2>{t.r("faq.h2")}</h2>
          {t.faq("faq.list")}
          {t.p("faq.more", { className: "small muted", style: { marginTop: 12 } })}
        </section>}
      </div>
      {t.on("faq") && t.faqLd("faq.list")}
      <JsonLd data={serviceLd("Шины оптом для шиномонтажей и СТО в СПб", "/partneram/", t.s("seo.description"))} />
    </>
  );
}
