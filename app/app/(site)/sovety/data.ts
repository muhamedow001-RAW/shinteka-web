import type { Article } from "@/lib/content";
import { getArticle, listPublished } from "@/lib/texts/articles";

// Чтение статей для публичных страниц. Страницы /sovety/* пересобираются раз в минуту (revalidate = 60),
// админка сбрасывает их сразу через revalidatePath; статьи, которые агент публикует сам, появятся не позже чем через минуту.
export const publishedArticles = (): Promise<Article[]> => listPublished("sovety");

export async function publishedArticle(slug: string): Promise<Article | null> {
  const a = await getArticle(slug);
  return a && a.status === "published" && (a.section ?? "sovety") === "sovety" ? a : null;
}
