import Link from "@/components/Link";
import { rub, type Filter } from "@/lib/catalog";
import { modelRows, sizeRows } from "@/lib/landing-prices";
import { bigCarExtra, tireKind, type Prices } from "@/lib/prices";
import type { Tire } from "@/lib/types";

/** «Зимние шины 205/55 R16: цена комплекта с монтажом» — модели (страница размера) или размеры (страница диаметра) */
export default function SetPrices({ f, title, items, prices }: { f: Filter; title: string; items: Tire[]; prices: Prices }) {
  const rows = f.width ? modelRows(prices, items) : sizeRows(prices, items, f);
  const sets = rows.flatMap((r) => (r.set === null ? [] : [r.set]));
  if (rows.length < 2 || !sets.length) return null;
  const from = (studded: boolean) => Math.min(...items.filter((t) => t.season === "winter" && t.studded === studded).map((t) => t.price));
  const [spikes, friction] = [from(true), from(false)];
  // доплата за большую машину есть только там, где считаем по легковой колонке прайса
  const car = items.find((t) => tireKind(t) === "car" && !t.lightTruck);
  const extra = car ? 4 * bigCarExtra(prices, "replace", car) : 0;
  return (
    <section className="section-tight" aria-labelledby="set-prices-h">
      <h2 id="set-prices-h">{title}: цена комплекта с монтажом</h2>
      <p style={{ marginBottom: 12, maxWidth: "65ch" }}>
        Четыре шины вместе с полным шиномонтажом — от {rub(Math.min(...sets))}.
        {Number.isFinite(spikes) && Number.isFinite(friction) ? ` Шипованные стоят от ${rub(spikes)} за шину, липучка — от ${rub(friction)}.` : ""}
        {extra > 0 ? ` Для кроссовера, внедорожника и минивэна монтаж дороже на ${rub(extra)} за комплект.` : ""}
      </p>
      <div className="table-scroll">
        <table className="t t-fit t-set">
          <thead><tr><th scope="col">{f.width ? "Модель" : "Размер"}</th><th scope="col">За шину</th><th scope="col">4 шт с монтажом</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td><Link href={r.href}>{r.label}</Link> <span className="small muted">{r.note}</span></td>
                <td className="num">{f.width ? "" : "от "}{rub(r.price)}</td>
                <td className="num">{r.set === null ? <span className="small muted">есть {r.qty} шт</span> : <>{f.width ? "" : "от "}{rub(r.set)}</>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
