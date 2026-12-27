// обновление раз в минуту: статьи агента появляются без пересборки
export const revalidate = 60;
import { pageMeta, pageTexts } from "@/lib/texts/render";
import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import ArticleImage from "@/components/ArticleImage";
import { catalog } from "@/lib/catalog";
import { illustrations } from "@/lib/illustration";
import { SITE } from "@/lib/site";
import { publishedArticles } from "./data";
import s from "./sovety.module.css";

export const generateMetadata = () => pageMeta("sovety", "/sovety/");

export default async function SovetyPage() {
  const list = await publishedArticles();
  const t = await pageTexts("sovety");
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Советы" }]} />
      <div className={s.head}>
        <div>
          <h1>{t.r("hero.h1")}</h1>
          {t.p("hero.lead", { className: "lead" })}
        </div>
      </div>
      <div className={s.list} style={{ paddingBottom: 0 }}>
        <article className={s.card}>
          <Link href="/sovety/kalkulyator-shin/">{t.s("hero.calc")}</Link>
          {t.p("hero.calcText")}
        </article>
      </div>
      {list.length === 0 ? (
        <p className={s.empty}>Статьи скоро появятся.</p>
      ) : (
        <div className={s.list}>
          {illustrations(list, catalog()).map(({ pic, ...a }) => (
            <article key={a.slug} className={s.card}>
              {pic.kind !== "video" && <ArticleImage src={pic.src} alt="" sizes="(max-width: 760px) 100vw, 560px" />}
              <Link href={`/sovety/${a.slug}/`}>{a.h1}</Link>
              <p>{a.description}</p>
            </article>
          ))}
        </div>
      )}
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "ItemList",
        itemListElement: list.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE.url}/sovety/${a.slug}/`, name: a.h1 })),
      }} />
    </div>
  );
}
