import { catalog } from "@/lib/catalog";
import { listPublished } from "@/lib/texts/articles";
import { SITE } from "@/lib/site";
import { dzenFeed } from "@/lib/social";

// Лента для Дзена (Студия → Настройки → Свой сайт). Нужны: канал с 10 подписчиками, сайт в интернете, не меньше 10 материалов в ленте.
export const dynamic = "force-dynamic";

export async function GET() {
  const at = (a: { publishedAt: string | null; createdAt: string }) => a.publishedAt ?? a.createdAt;
  const items = (await listPublished()).sort((a, b) => at(b).localeCompare(at(a))).slice(0, 12);
  return new Response(dzenFeed(items, SITE.url, catalog()), { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
}
