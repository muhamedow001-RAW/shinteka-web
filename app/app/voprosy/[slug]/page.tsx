import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleView from "@/components/ArticleView";
import { articleMeta, publishedIn, staticParams } from "@/lib/section-page";

type Props = { params: Promise<{ slug: string }> };

// новые материалы агента появляются без пересборки (раз в минуту)
export const revalidate = 60;
export const generateStaticParams = () => staticParams("voprosy");
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return articleMeta(await publishedIn("voprosy", (await params).slug));
}

export default async function Page({ params }: Props) {
  const a = await publishedIn("voprosy", (await params).slug);
  if (!a) notFound();
  return <ArticleView a={a} />;
}
