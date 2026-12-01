import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { SITE } from "@/lib/site";
import Blocks, { faqItems } from "../Blocks";
import { publishedArticle, publishedArticles } from "../data";
import s from "../sovety.module.css";

type Props = { params: Promise<{ slug: string }> };

// Известные slug пререндерятся (generateStaticParams), новые — по первому запросу; обновление раз в минуту.
export const revalidate = 60;

export async function generateStaticParams() {
  return (await publishedArticles()).map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await publishedArticle((await params).slug);
  if (!a) return {};
  return {
    title: a.title,
    description: a.description,
    keywords: a.keywords,
    alternates: { canonical: `/sovety/${a.slug}/` },
    openGraph: { type: "article", title: a.title, description: a.description, publishedTime: a.publishedAt ?? undefined },
  };
}

const dateRu = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" });

export default async function ArticlePage({ params }: Props) {
  const a = await publishedArticle((await params).slug);
  if (!a) notFound(); // черновики, отклонённые и снятые с публикации — 404
  const url = `${SITE.url}/sovety/${a.slug}/`;
  const faq = faqItems(a.blocks);
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Советы", href: "/sovety/" }, { name: a.h1 }]} />
      <article className={s.article}>
        <h1>{a.h1}</h1>
        {a.publishedAt && <p className={s.meta}>Шинтека · {dateRu(a.publishedAt)}</p>}
        <Blocks blocks={a.blocks} />
        {a.relatedLinks.length > 0 && (
          <nav className={s.related} aria-label="Читайте также">
            <h2>Подобрать шины и монтаж</h2>
            <ul>
              {a.relatedLinks.map((l) => <li key={l.href}><Link href={l.href}>{l.label} →</Link></li>)}
            </ul>
          </nav>
        )}
      </article>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Article",
        headline: a.h1,
        description: a.description,
        inLanguage: "ru",
        mainEntityOfPage: url,
        url,
        datePublished: a.publishedAt ?? a.createdAt,
        dateModified: a.publishedAt ?? a.createdAt,
        image: `${SITE.url}/brand/owl.svg`,
        author: { "@type": "Organization", name: SITE.name, url: SITE.url },
        publisher: { "@type": "Organization", name: SITE.name, logo: { "@type": "ImageObject", url: `${SITE.url}/brand/icon.svg` } },
      }} />
      {faq.length > 0 && (
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }} />
      )}
    </div>
  );
}
