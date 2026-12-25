import { catalog } from "@/lib/catalog";
import { yandexFeed } from "@/lib/feeds";
import { SITE } from "@/lib/site";
import { getLegal } from "@/lib/store";
import { readStockAt } from "@/lib/sync/freshness";

// Товарный фид для Яндекс Товаров (Вебмастер): те же цены и наличие, что на сайте, — строится на каждый запрос.
export const dynamic = "force-dynamic";

export async function GET() {
  const [legal, stockAt] = await Promise.all([getLegal(), readStockAt()]);
  return new Response(yandexFeed(catalog(), SITE.url, legal.operator || SITE.name, stockAt ? new Date(stockAt) : undefined), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
}
