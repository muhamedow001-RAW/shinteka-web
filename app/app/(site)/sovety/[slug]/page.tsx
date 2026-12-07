import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleView from "@/components/ArticleView";
import { articleMeta, publishedIn, staticParams } from "@/lib/section-page";

type Props = { params: Promise<{ slug: string }> };

// Известные slug пререндерятся, новые — по первому запросу; обновление раз в минуту.
export const revalidate = 60;
export const generateStaticParams = () => staticParams("sovety");
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return articleMeta(await publishedIn("sovety", (await params).slug));
}

export default async function ArticlePage({ params }: Props) {
  const a = await publishedIn("sovety", (await params).slug);
  if (!a) notFound(); // черновики, отклонённые и снятые с публикации — 404
  return <ArticleView a={a} />;
}
