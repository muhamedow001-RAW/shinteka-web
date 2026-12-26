import Link from "@/components/Link";
import { SELL_TIERS, perSet, rub } from "@/lib/b2b";

/** Для шиномонтажей и продавцов, которые смотрят каталог как закупку. Одна строка внизу: покупателю она не мешает */
export default function TradeLine() {
  const [low, high] = [SELL_TIERS[0], SELL_TIERS[SELL_TIERS.length - 1]].map((t) => perSet(t.pct));
  return (
    <aside className="trade-line" aria-label="Для шиномонтажей и продавцов шин">
      <p><b>У вас шиномонтаж или продаёте шины?</b> Ваша цена ниже розничной: с комплекта это в среднем {rub(low)}–{rub(high)}, склад не нужен.</p>
      <Link href="/partneram/shinomontazham/">Условия для шиномонтажей →</Link>
    </aside>
  );
}
