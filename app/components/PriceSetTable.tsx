import { rub } from "@/lib/catalog";
import type { Prices } from "@/lib/prices";

/** Короткий прайс: полный шиномонтаж комплекта (4 колеса) по диаметрам — легковой и «низкий профиль / RunFlat / SUV». */
export default function PriceSetTable({ prices, limit }: { prices: Prices; limit?: number }) {
  const [car, lp] = prices.mount;
  const n = Math.min(limit ?? lp.cols.length, lp.cols.length);
  return (
    <table className="t num">
      <thead><tr><th>Диаметр</th><th>Легковой</th><th>Низкий профиль, RunFlat, SUV</th></tr></thead>
      <tbody>{lp.cols.slice(0, n).map((c, i) => <tr key={c}><td>{c}</td><td>{rub(car.total1[i] * 4)}</td><td>{rub(lp.total1[i] * 4)}</td></tr>)}</tbody>
    </table>
  );
}
