import type { Metadata } from "next";
import { getArticle, listPublished, articlePath, sectionOf, type Article, type Section } from "@/lib/content";

/** Общие функции страниц рубрик: опубликованная статья своей рубрики или null (→ 404) */
export async function publishedIn(section: Section, slug: string): Promise<Article | null> {
  const a = await getArticle(slug);
  return a && a.status === "published" && sectionOf(a) === section ? a : null;
}

export const staticParams = async (section: Section) => (await listPublished(section)).map((a) => ({ slug: a.slug }));

export function articleMeta(a: Article | null): Metadata {
  if (!a) return {};
  return {
    title: a.title,
    description: a.description,
    keywords: a.keywords,
    alternates: { canonical: articlePath(a) },
    openGraph: { type: "article", title: a.title, description: a.description, publishedTime: a.publishedAt ?? undefined, modifiedTime: a.updatedAt ?? undefined },
  };
}
