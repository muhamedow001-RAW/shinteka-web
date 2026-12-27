import { Crumbs } from "@/components/JsonLd";
import { pageMeta, pageTexts } from "@/lib/texts/render";

export const generateMetadata = () => pageMeta("garantiya", "/garantiya/");

export default async function Garantiya() {
  const t = await pageTexts("garantiya");
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Гарантия и возврат" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        {t.p("hero.lead", { className: "lead" })}
      </section>

      {t.flow({
        good: (
          <section className="section-tight prose">
            <h2>{t.r("good.h2")}</h2>
            {t.p("good.intro")}
            <ul>{t.li("good.list")}</ul>
            {t.p("good.text")}
          </section>
        ),
        defect: (
          <section className="section-tight prose">
            <h2>{t.r("defect.h2")}</h2>
            {t.p("defect.intro")}
            <ul>{t.li("defect.list")}</ul>
            {t.p("defect.text")}
          </section>
        ),
        maker: (
          <section className="section-tight prose">
            <h2>{t.r("maker.h2")}</h2>
            {t.p("maker.text")}
          </section>
        ),
        how: (
          <section className="section-tight prose">
            <h2>{t.r("how.h2")}</h2>
            <ul>{t.li("how.list")}</ul>
            {t.p("how.note", { className: "small muted", style: { marginTop: 16 } })}
          </section>
        ),
      })}
    </div>
  );
}
