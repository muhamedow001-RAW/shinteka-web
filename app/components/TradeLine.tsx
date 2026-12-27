import Link from "@/components/Link";
import { pageTexts } from "@/lib/texts/render";
import { SELL_TIERS, perSet, rub } from "@/lib/b2b";

/** Для шиномонтажей и продавцов, которые смотрят каталог как закупку. Одна строка внизу: покупателю она не мешает */
export default async function TradeLine() {
  const [low, high] = [SELL_TIERS[0], SELL_TIERS[SELL_TIERS.length - 1]].map((t) => perSet(t.pct));
  // \u2060 — вилка «820 ₽–1 650 ₽» не рвётся после тире
  const t = await pageTexts("obshee", { "от": rub(low), "до": `\u2060${rub(high)}` });
  if (!t.on("trade")) return null;
  return (
    <aside className="trade-line" aria-label="Для шиномонтажей и продавцов шин">
      {t.p("trade.text")}
      <Link href="/partneram/shinomontazham/">{t.s("trade.link")}</Link>
    </aside>
  );
}
