import { requireAdmin } from "@/lib/auth";
import { getPrices } from "@/lib/store";
import Versions from "../_shell/Versions";
import PriceForm from "./PriceForm";
import StaleArticles from "./StaleArticles";

/** Отпечаток прайса: после отката форма пересоздаётся с возвращёнными цифрами */
const stamp = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i); return (h >>> 0).toString(36); };

export default async function AdminPrices() {
  await requireAdmin();
  const p = await getPrices();
  return (
    <>
      <h1>Цены на шиномонтаж, диски, хранение</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Меняете цифру — после сохранения она сразу на сайте: калькулятор, таблицы, карточки шин, корзина. В статьях суммы записаны текстом: где осталась прежняя, покажем под прайсом. Каждое сохранение можно откатить — список версий внизу.</p>
      <PriceForm key={stamp(JSON.stringify(p))} p={p} />
      <StaleArticles />
      <Versions file="prices.json" title="Версии прайса" />
    </>
  );
}
