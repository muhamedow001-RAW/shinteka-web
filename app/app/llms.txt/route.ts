import { brandsInStock, catalog, rub } from "@/lib/catalog";
import { articlePath } from "@/lib/content";
import { listPublished } from "@/lib/texts/articles";
import { setFull } from "@/lib/prices";
import { contacts } from "@/lib/contacts";
import { SITE } from "@/lib/site";
import { getActivePoints, getDelivery, getPrices } from "@/lib/store";

// Краткая справка о магазине для ИИ-помощников, которые читают llms.txt. Только факты из каталога и админки.
// Google и Яндекс файл не используют (ответы ИИ у них строятся по обычному поиску) — это дополнение, а не замена SEO.
export const dynamic = "force-dynamic";

export async function GET() {
  const [points, prices, delivery, articles, { phone }] = await Promise.all([getActivePoints(), getPrices(), getDelivery(), listPublished(), contacts()]);
  const tires = catalog();
  const min = Math.min(...tires.map((t) => t.price));
  const u = SITE.url;
  const zone = delivery.zones.map((z) => z.price);
  const text = `# Шинтека

> Интернет-магазин шин со своими точками шиномонтажа в Санкт-Петербурге и Ленинградской области. Шины ставят в день покупки, оплата при получении.

## Коротко
- В наличии: ${tires.length} позиций${tires.length ? `, цены от ${rub(min)} за шину` : ""}. Бренды: ${brandsInStock().map((b) => b.name).join(", ")}.
- Шиномонтаж комплекта из 4 колёс: R15 — ${rub(setFull(prices, "car", 15))}, R16 — ${rub(setFull(prices, "car", 16))}, R17 — ${rub(setFull(prices, "car", 17))}, R18 — ${rub(setFull(prices, "car", 18))} (легковые, обычный профиль).
- Со своими шинами монтаж по той же цене. Онлайн-записи нет, живая очередь.
- Доставка по Санкт-Петербургу и ближайшим районам Ленобласти: ${zone.length ? `от ${rub(Math.min(...zone))} до ${rub(Math.max(...zone))}` : "по зонам"}. Самовывоз с точек бесплатно, заказ со склада готовят 1–2 дня.
- Телефон: ${phone}

## Точки
${points.map((p) => `- [${p.name}](${u}/shinomontazh/${p.slug}/): ${p.address}. ${p.hours}`).join("\n")}

## Разделы
- [Каталог шин](${u}/shiny/)
- [Цены на шиномонтаж](${u}/shinomontazh/ceny/)
- [Доставка и оплата](${u}/dostavka/)
- [Гарантия и возврат](${u}/garantiya/)
- [Шинный калькулятор](${u}/sovety/kalkulyator-shin/)
- [Как проверяем материалы](${u}/redakciya/)

## Ответы и статьи
${articles.map((a) => `- [${a.h1 || a.title}](${u}${articlePath(a)})`).join("\n")}
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
