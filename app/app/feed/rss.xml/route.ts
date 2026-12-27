import { articlePath } from "@/lib/content";
import { listPublished } from "@/lib/texts/articles";
import { rssFeed } from "@/lib/feeds";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = (await listPublished()).slice(0, 50).map((a) => ({ title: a.h1 || a.title, url: SITE.url + articlePath(a), description: a.description, at: a.publishedAt ?? a.createdAt }));
  return new Response(rssFeed(items, SITE.url), { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
}
