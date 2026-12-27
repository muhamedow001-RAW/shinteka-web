import { Fragment } from "react";
import { Crumbs } from "@/components/JsonLd";
import Operator, { PdContact } from "@/components/Operator";
import { getLegal } from "@/lib/store";
import { pageMeta, pageTexts } from "@/lib/texts/render";

export const generateMetadata = () => pageMeta("soglasie", "/soglasie/");
export const dynamic = "force-dynamic";

export default async function Soglasie() {
  const [legal, t] = await Promise.all([getLegal(), pageTexts("soglasie")]);
  return (
    <div className="wrap prose section-tight" style={{ maxWidth: 820 }}>
      <Crumbs items={[{ name: "Согласие на обработку персональных данных" }]} />
      <h1>{t.r("hero.h1")}</h1>
      {t.p("hero.lead", { className: "lead" })}
      <Operator legal={legal} />
      {t.rows("body.list").map((x, i) => <Fragment key={i}><h2>{t.rich(x.title)}</h2><p>{t.rich(x.text)}</p></Fragment>)}
      <h2>{t.r("end.h2")}</h2>
      <p>{t.r("end.ask")} <PdContact email={legal.email} />{t.r("end.askEnd")}</p>
      {t.p("end.more")}
    </div>
  );
}
