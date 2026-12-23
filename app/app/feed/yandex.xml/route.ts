import { catalog } from "@/lib/catalog";
import { yandexFeed } from "@/lib/feeds";
import { SITE } from "@/lib/site";
import { getLegal } from "@/lib/store";

// Товарный фид для Яндекс Товаров (Вебмастер): те же цены и наличие, что на сайте, — строится на каждый запрос.
export const dynamic = "force-dynamic";

export async function GET() {
  const legal = await getLegal();
  return new Response(yandexFeed(catalog(), SITE.url, legal.operator || SITE.name), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
}
