"use client";
import { MAX_PER_LINE } from "@/lib/stock";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";

export interface CartItem { tireId: string; qty: number }
interface Cart { items: CartItem[]; set: (id: string, qty: number) => void; add: (id: string, qty: number) => void; clear: () => void; count: number; ready: boolean }

const Ctx = createContext<Cart | null>(null);
const KEY = "shinteka-cart-v1";

// Корзина в localStorage как внешнее хранилище (useSyncExternalStore — без setState в эффектах)
const listeners = new Set<() => void>();
let cache: CartItem[] | null = null;
const EMPTY: CartItem[] = [];
function readStore(): CartItem[] {
  if (cache) return cache;
  // испорченная запись не должна ронять страницы: берём только то, что похоже на позиции корзины
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
    cache = Array.isArray(v) ? v.filter((x): x is CartItem => typeof x?.tireId === "string" && Number.isInteger(x.qty) && x.qty > 0) : [];
  } catch { cache = []; }
  return cache!;
}
function writeStore(next: CartItem[]) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* приватный режим */ }
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; l(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(subscribe, readStore, () => EMPTY);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const set = useCallback((id: string, qty: number) => {
    const xs = readStore();
    writeStore(qty <= 0 ? xs.filter((x) => x.tireId !== id) : xs.some((x) => x.tireId === id) ? xs.map((x) => (x.tireId === id ? { ...x, qty } : x)) : [...xs, { tireId: id, qty }]);
  }, []);
  const add = useCallback((id: string, qty: number) => {
    const xs = readStore();
    writeStore(xs.some((x) => x.tireId === id) ? xs.map((x) => (x.tireId === id ? { ...x, qty: x.qty + qty } : x)) : [...xs, { tireId: id, qty }]);
  }, []);
  const clear = useCallback(() => writeStore([]), []);
  return <Ctx.Provider value={{ items, set, add, clear, count: items.reduce((a, x) => a + x.qty, 0), ready }}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart вне CartProvider");
  return c;
}

export function CartLink() {
  const { count } = useCart();
  return (
    <a href="/korzina/" className="hdr-cart" aria-label={`Корзина, ${count} шт.`}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M6 6h15l-1.5 9h-12z"/><path d="M6 6 5 3H2"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>
      <span>Корзина</span>
      {count > 0 && <b className="hdr-count">{count}</b>}
    </a>
  );
}

/** Телефон: цена и кнопка над нижней панелью, пока основная кнопка не на экране (вид — .buybar в components.css) */
function BuyBar({ qty, sum, total, inCart, onAdd }: { qty: number; sum: number; total: number; inCart: number; onAdd: () => void }) {
  const mark = useRef<HTMLSpanElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    const main = mark.current?.parentElement;
    if (!main) return;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { threshold: 0.6, rootMargin: "0px 0px -64px 0px" });
    io.observe(main);
    return () => io.disconnect();
  }, []);
  const rub = (n: number) => `${n.toLocaleString("ru-RU")} ₽`;
  return (
    <>
      <span ref={mark} hidden />
      {away && (
        <div className="buybar num" role="region" aria-label="Покупка">
          <div><b>{rub(sum)}</b><span>{qty} шт · с монтажом {rub(total)}</span></div>
          {inCart > 0 ? <a href="/korzina/" className="btn btn-primary">Оформить · {inCart} шт</a> : <button type="button" className="btn btn-primary" onClick={onAdd}>В корзину · {qty} шт</button>}
        </div>
      )}
    </>
  );
}

/** Кнопка покупки со следующим шагом: выбор количества → «В корзину» → «Оформить заказ» */
export function AddToCart({ tireId, max: stock, defaultQty = 4, compact = false, bar }: { tireId: string; max: number; defaultQty?: number; compact?: boolean; /** цена шины и монтажа одного колеса — для полосы покупки на телефоне */ bar?: { price: number; mount: number } }) {
  const { add, items } = useCart();
  const max = Math.min(stock, MAX_PER_LINE);
  const options = [...new Set([1, 2, Math.min(4, max)])].filter((n) => n <= max); // осталось 3 — предлагаем 3
  const [qty, setQty] = useState(Math.min(defaultQty, max));
  const inCart = items.find((x) => x.tireId === tireId)?.qty ?? 0;
  if (max <= 0) return <button className="btn btn-primary" disabled>Нет в наличии</button>;
  if (compact) return inCart > 0
    ? <a href="/korzina/" className="btn btn-secondary">✓ В корзине · оформить</a>
    : <button type="button" className="btn btn-primary" onClick={() => add(tireId, qty)}>В корзину · {qty} шт</button>;
  return (
    <div className="buy">
      {options.length > 1 && (
        <div className="buy-qty" role="radiogroup" aria-label="Количество">
          {options.map((n) => <button key={n} type="button" role="radio" aria-checked={qty === n} className={`chip${qty === n ? " on" : ""}`} onClick={() => setQty(n)}>{n} шт</button>)}
        </div>
      )}
      <div className="buy-act">
      {inCart > 0 ? (
        <div className="buy-next" role="status">
          <span>✓ В корзине {inCart} шт</span>
          <a href="/korzina/" className="btn btn-primary">Оформить заказ →</a>
          {inCart + qty <= max && <button type="button" className="btn btn-quiet btn-sm" onClick={() => add(tireId, qty)}>Добавить ещё {qty}</button>}
        </div>
      ) : (
        <button type="button" className="btn btn-primary" onClick={() => add(tireId, qty)}>В корзину · {qty} шт</button>
      )}
      {bar && <BuyBar qty={qty} sum={qty * bar.price} total={qty * (bar.price + bar.mount)} inCart={inCart} onAdd={() => add(tireId, qty)} />}
      </div>
    </div>
  );
}
