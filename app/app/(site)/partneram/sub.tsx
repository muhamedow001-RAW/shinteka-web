import type { ReactNode } from "react";
import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { B2B_VARS } from "@/lib/b2b";
import { pageMeta, pageTexts, type Texts } from "@/lib/texts/render";
import { B2BBar, B2BCta, B2BSiblings, MoneyTable, serviceLd } from "./parts";

/** Подстраницы раздела устроены одинаково: первый экран, блоки по порядку, вопросы, заявка. Тексты — lib/texts/pages/business.ts */
export default function subPage(o: { id: "shinomontazham" | "bez-sklada" | "punkt-vydachi"; path: string; crumb: string; service: string; money: "sell" | "pickup" }) {
  const generateMetadata = () => pageMeta(o.id, o.path, B2B_VARS);

  async function Page() {
    // набор блоков у трёх страниц чуть разный — ключи проверяет тест реестра
    const t = (await pageTexts(o.id, B2B_VARS)) as unknown as Texts;
    const sec = (b: string, body: ReactNode) => <section className="section-tight"><h2>{t.r(`${b}.h2`)}</h2>{body}</section>;
    const nodes: Record<string, ReactNode> = {
      what: sec("what", <><ul>{t.li("what.list")}</ul>{t.p("what.after")}</>),
      how: sec("how", <><ol>{t.li("how.list")}</ol>{t.p("how.after")}</>),
      money: sec("money", <>{t.p("money.text")}<MoneyTable kind={o.money} /></>),
      faq: sec("faq", t.faq("faq.list")),
      ...(o.id === "shinomontazham" ? { more: sec("more", <>{t.p("more.text")}{t.p("more.note", { className: "small muted" })}</>) } : {}),
    };
    return (
      <>
        <B2BBar current={o.path} />
        <section className="hero">
          <div className="wrap">
            <Crumbs items={[{ name: "Партнёрам", href: "/partneram/" }, { name: o.crumb }]} />
            <div className="b2b-text">
              {t.p("hero.eyebrow", { className: "eyebrow" })}
              <h1>{t.r("hero.h1")}</h1>
              {t.p("hero.lead", { className: "lead" })}
              <div className="row" style={{ marginTop: 16 }}>
                <Link href="/partneram/#zayavka" className="btn btn-primary">{t.s("hero.btn")}</Link>
              </div>
            </div>
          </div>
        </section>

        <div className="wrap b2b-text">{t.flow(nodes)}</div>

        <div className="wrap">
          <B2BCta>{t.p("cta.text", { className: "muted" })}</B2BCta>
          <B2BSiblings current={o.path} />
        </div>
        {t.on("faq") && t.faqLd("faq.list")}
        <JsonLd data={serviceLd(o.service, o.path, t.s("seo.description"))} />
      </>
    );
  }
  return { generateMetadata, Page };
}
