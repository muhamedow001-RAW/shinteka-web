import { pageMeta, pageTexts } from "@/lib/texts/render";
import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import ArticleImage from "@/components/ArticleImage";
import { catalog } from "@/lib/catalog";
import { illustrations } from "@/lib/illustration";
import { CATEGORIES, articlePath } from "@/lib/content";
import { listPublished } from "@/lib/texts/articles";
import { SITE } from "@/lib/site";

export const revalidate = 60;

export const generateMetadata = () => pageMeta("blog", "/blog/");

const dateRu = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" });

export default async function Blog() {
  const list = await listPublished("blog");
  const t = await pageTexts("blog");
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Блог" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        {t.p("hero.lead", { className: "lead" })}
      </section>
      {list.length === 0 ? <p className="muted">Записи скоро появятся.</p> : (
        <div className="blog-list">
          {illustrations(list, catalog()).map(({ pic, ...a }) => (
            <Link key={a.slug} href={articlePath(a)} className="blog-card">
              {pic.kind !== "video" && <ArticleImage src={pic.src} alt="" sizes="(max-width: 700px) 100vw, 380px" />}
              <span className="small muted">{a.category ? CATEGORIES[a.category] : "Блог"}{a.publishedAt ? ` · ${dateRu(a.publishedAt)}` : ""}</span>
              <b>{a.h1}</b>
              <span className="small muted">{a.description}</span>
            </Link>
          ))}
        </div>
      )}
      {t.p("hero.end", { className: "small muted section-tight" })}
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Blog",
        name: "Блог Шинтеки",
        url: `${SITE.url}/blog/`,
        blogPost: list.map((a) => ({ "@type": "BlogPosting", headline: a.h1, url: `${SITE.url}${articlePath(a)}`, datePublished: a.publishedAt ?? a.createdAt })),
      }} />
    </div>
  );
}
