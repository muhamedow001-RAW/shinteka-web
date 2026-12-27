import { OG_BASE, OG_IMAGE, fitDesc, fitTitle } from "./seo";
import type { Metadata } from "next";
import { catalog } from "./catalog";
import { illustration, shareImage } from "./illustration";
import { getArticle, listPublished } from "@/lib/texts/articles";
import { articlePath, sectionOf, type Article, type Section } from "@/lib/content";

/** Общие функции страниц рубрик: опубликованная статья своей рубрики или null (→ 404) */
export async function publishedIn(section: Section, slug: string): Promise<Article | null> {
  const a = await getArticle(slug);
  return a && a.status === "published" && sectionOf(a) === section ? a : null;
}

export const staticParams = async (section: Section) => (await listPublished(section)).map((a) => ({ slug: a.slug }));

export function articleMeta(a: Article | null): Metadata {
  if (!a) return {};
  const pic = illustration(a, catalog()), share = shareImage(pic);
  return {
    title: fitTitle(a.title),
    description: fitDesc(a.description),
    keywords: a.keywords,
    alternates: { canonical: articlePath(a) },
    openGraph: { ...OG_BASE, url: articlePath(a), images: [share ? { url: share, alt: pic.alt, ...(pic.kind === "stock" ? { width: 1280, height: 720 } : {}) } : OG_IMAGE], type: "article", title: a.title, description: a.description, publishedTime: a.publishedAt ?? undefined, modifiedTime: a.updatedAt ?? undefined },
  };
}
