// обновление раз в минуту: статьи агента появляются без пересборки
export const revalidate = 60;
import type { Metadata } from "next";
import { og } from "@/lib/seo";
import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import ArticleImage from "@/components/ArticleImage";
import { catalog } from "@/lib/catalog";
import { illustration } from "@/lib/illustration";
import { SITE } from "@/lib/site";
import { publishedArticles } from "./data";
import s from "./sovety.module.css";

export const metadata: Metadata = {
  title: "Советы по выбору шин и шиномонтажу в СПб",
  description: "Советы Шинтеки: как выбрать зимние и летние шины для Петербурга, прочитать маркировку и год выпуска, когда переобуваться и как хранить шины.",
  alternates: { canonical: "/sovety/" }, openGraph: og("/sovety/"),
};

export default async function SovetyPage() {
  const list = await publishedArticles();
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Советы" }]} />
      <div className={s.head}>
        <div>
          <h1>Советы по шинам</h1>
          <p className="lead">Коротко и по делу: как выбрать шины под петербургскую зиму, читать маркировку и не попасть в очередь на шиномонтаж.</p>
        </div>
      </div>
      <div className={s.list} style={{ paddingBottom: 0 }}>
        <article className={s.card}>
          <Link href="/sovety/kalkulyator-shin/">Шинный калькулятор</Link>
          <p>Сравните два размера: диаметр, клиренс, погрешность спидометра и допуск до 3%.</p>
        </article>
      </div>
      {list.length === 0 ? (
        <p className={s.empty}>Статьи скоро появятся.</p>
      ) : (
        <div className={s.list}>
          {list.map((a) => { const pic = illustration(a, catalog()); return (
            <article key={a.slug} className={s.card}>
              {pic && pic.kind !== "video" && <ArticleImage src={pic.src} alt="" sizes="(max-width: 760px) 100vw, 560px" />}
              <Link href={`/sovety/${a.slug}/`}>{a.h1}</Link>
              <p>{a.description}</p>
            </article>
          ); })}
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
