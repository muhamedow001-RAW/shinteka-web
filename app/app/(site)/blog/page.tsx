import type { Metadata } from "next";
import { og } from "@/lib/seo";
import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import ArticleImage from "@/components/ArticleImage";
import { catalog } from "@/lib/catalog";
import { illustration } from "@/lib/illustration";
import { CATEGORIES, articlePath, listPublished } from "@/lib/content";
import { SITE } from "@/lib/site";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Блог Шинтеки — шины, диски и шиномонтаж в Петербурге",
  description: "Разборы и практика: как петербургская зима влияет на шины, что смотреть при покупке, как не переплатить за шиномонтаж. С источниками и подборками шин.",
  alternates: { canonical: "/blog/" }, openGraph: og("/blog/"),
};

const dateRu = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" });

export default async function Blog() {
  const list = await listPublished("blog");
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Блог" }]} />
      <section className="section-tight">
        <h1>Блог</h1>
        <p className="lead">Разборы и практика для водителей Петербурга и Ленобласти. Из каждой записи — сразу к подходящим шинам.</p>
      </section>
      {list.length === 0 ? <p className="muted">Записи скоро появятся.</p> : (
        <div className="blog-list">
          {list.map((a) => { const pic = illustration(a, catalog()); return (
            <Link key={a.slug} href={articlePath(a)} className="blog-card">
              {pic && pic.kind !== "video" && <ArticleImage src={pic.src} alt="" sizes="(max-width: 700px) 100vw, 380px" />}
              <span className="small muted">{a.category ? CATEGORIES[a.category] : "Блог"}{a.publishedAt ? ` · ${dateRu(a.publishedAt)}` : ""}</span>
              <b>{a.h1}</b>
              <span className="small muted">{a.description}</span>
            </Link>
          ); })}
        </div>
      )}
      <p className="small muted section-tight">Короткие ответы — в разделе <Link href="/voprosy/">«Вопросы и ответы»</Link>, гайды — в <Link href="/sovety/">«Советах»</Link>.</p>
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
