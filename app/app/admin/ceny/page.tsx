import { requireAdmin } from "@/lib/auth";
import { totalsMismatch } from "@/lib/prices";
import { getPrices } from "@/lib/store";
import PriceForm from "./PriceForm";

export default async function AdminPrices() {
  await requireAdmin();
  const p = await getPrices();
  const warn = totalsMismatch(p);
  return (
    <>
      <h1>Цены на шиномонтаж, диски, хранение</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Меняете цифру — после сохранения она сразу на сайте: калькулятор, таблицы, карточки шин, корзина.</p>
      {warn.length > 0 && (
        <div className="panel" style={{ marginBottom: 16, borderColor: "var(--c-warning)" }}>
          <b>Итого не равно сумме операций:</b>
          <ul className="small">{warn.map((w) => <li key={w}>{w}</li>)}</ul>
          <span className="small muted">На сайте берётся «Итого». Если ошибка в операциях или в итоге — поправьте.</span>
        </div>
      )}
      <PriceForm p={p} />
    </>
  );
}
