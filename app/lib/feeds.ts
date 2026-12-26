import { SEASON_NAME, rub, sizeFull, totalQty } from "./catalog";
import type { Tire } from "./types";

// Выгрузки для поисковиков: товарный фид (YML — Яндекс Товары / Вебмастер) и RSS новых статей. Чистые функции, без файлов и сети.

/** Спецсимволы XML и непечатаемые знаки (Яндекс их запрещает) */
export const xml = (s: unknown) =>
  String(s ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** Дата с поясом Москвы: 2026-12-23T03:00:00+03:00 */
export const mskIso = (d: Date) => new Date(d.getTime() + 3 * 3600e3).toISOString().slice(0, 19) + "+03:00";

const CATS: Record<Tire["season"], number> = { winter: 2, summer: 3, allseason: 4 } as Record<Tire["season"], number>;

/** at — когда обновлялись цены и остатки, а не когда открыли фид: иначе старые данные выглядели бы свежими */
export function yandexFeed(tires: Tire[], site: string, company: string, at = new Date()): string {
  // одно предложение на один id; в фид идёт только то, что можно купить прямо сейчас
  const list = tires.filter((t) => t.price > 0 && totalQty(t) > 0);
  const offers = list.map((t) => {
    const kind = t.season === "winter" ? (t.studded ? "зимняя шипованная" : "зимняя нешипованная") : t.season === "summer" ? "летняя" : "всесезонная";
    const params: [string, string | number][] = [
      ["Сезон", SEASON_NAME[t.season].many], ...(t.season === "winter" ? [["Шипы", t.studded ? "Да" : "Нет"] as [string, string]] : []),
      ["Ширина профиля", t.width], ["Высота профиля", t.profile], ["Диаметр", `R${t.diameter}`],
      ["Индекс нагрузки", t.loadIndex], ["Индекс скорости", t.speedIndex], ["RunFlat", t.runflat ? "Да" : "Нет"],
    ];
    const name = `Шина ${t.brand} ${t.model} ${sizeFull(t)} ${t.loadIndex}${t.speedIndex} ${kind}`;
    return [
      `<offer id="${xml(t.id)}" available="true">`,
      `<name>${xml(name)}</name>`,
      `<vendor>${xml(t.brand)}</vendor>`,
      `<url>${xml(`${site}/shina/${t.slug}/`)}</url>`,
      `<price>${t.price}</price><currencyId>RUR</currencyId><categoryId>${CATS[t.season] ?? 1}</categoryId>`,
      t.image ? `<picture>${xml(t.image)}</picture>` : "",
      "<delivery>true</delivery><pickup>true</pickup>",
      // до точки везём бесплатно, со склада готовим 1–2 дня (владелец 05.12); срок доставки на адрес согласует менеджер — в фид его не пишем
      `<pickup-options><option cost="0" days="${t.stock.some((s) => s.pointId !== "supplier" && s.qty > 0) ? "0" : "1-2"}"/></pickup-options>`,
      `<description>${xml(`${name}. ${rub(t.price)} за шину. Самовывоз с точек в Санкт-Петербурге и Янино с шиномонтажом в день покупки или доставка по СПб и Ленобласти.`)}</description>`,
      "<sales_notes>Оплата при получении</sales_notes>",
      ...params.map(([k, v]) => `<param name="${xml(k)}">${xml(v)}</param>`),
      "</offer>",
    ].filter(Boolean).join("");
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<yml_catalog date="${mskIso(at)}"><shop><name>Шинтека</name><company>${xml(company)}</company><url>${xml(site)}/</url>
<currencies><currency id="RUR" rate="1"/></currencies>
<categories><category id="1">Шины</category><category id="2" parentId="1">Зимние шины</category><category id="3" parentId="1">Летние шины</category><category id="4" parentId="1">Всесезонные шины</category></categories>
<offers>
${offers.join("\n")}
</offers></shop></yml_catalog>
`;
}

export interface RssItem { title: string; url: string; description: string; at: string }
export const rssFeed = (items: RssItem[], site: string) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Шинтека — вопросы, советы и блог о шинах</title><link>${xml(site)}/</link><atom:link href="${xml(site)}/feed/rss.xml" rel="self" type="application/rss+xml"/><description>Как выбрать шины, цены шиномонтажа в Санкт-Петербурге, ответы на вопросы водителей.</description><language>ru</language>
${items.map((i) => `<item><title>${xml(i.title)}</title><link>${xml(i.url)}</link><guid isPermaLink="true">${xml(i.url)}</guid><pubDate>${new Date(i.at).toUTCString()}</pubDate><description>${xml(i.description)}</description></item>`).join("\n")}
</channel></rss>
`;
