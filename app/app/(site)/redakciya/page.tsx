import { Crumbs } from "@/components/JsonLd";
import { pageMeta, pageTexts } from "@/lib/texts/render";

export const generateMetadata = () => pageMeta("redakciya", "/redakciya/");

export default async function Redakciya() {
  const t = await pageTexts("redakciya");
  return (
    <div className="wrap prose section-tight" style={{ maxWidth: 820 }}>
      <Crumbs items={[{ name: "Как мы проверяем материалы" }]} />
      <h1>{t.r("hero.h1")}</h1>
      {t.p("hero.lead", { className: "lead" })}
      {t.flow({
        facts: <><h2>{t.r("facts.h2")}</h2><ul>{t.li("facts.list")}</ul></>,
        check: <><h2>{t.r("check.h2")}</h2><ul>{t.li("check.list")}</ul></>,
        update: <><h2>{t.r("update.h2")}</h2>{t.p("update.text")}{t.p("update.note", { className: "small muted" })}</>,
      })}
    </div>
  );
}
