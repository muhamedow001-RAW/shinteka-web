"use client";
import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { openCatalog } from "./CatalogMenu";
import { useCart } from "./cart";

const I = ({ d }: { d: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/** Нижняя панель на телефоне: главное — каталог, точки, корзина, звонок */
export default function TabBar({ phoneHref, call, v2 }: { phoneHref: string; call: string; v2?: boolean }) {
  const path = usePathname();
  const { count } = useCart();
  const on = (p: string) => (path === p ? " on" : "");
  return (
    <nav className="tabbar" aria-label="Основная навигация">
      <Link href="/" className={`tb${on("/")}`}><I d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />Главная</Link>
      <button type="button" className="tb" onClick={openCatalog}><I d="M4 6h16M4 12h16M4 18h16" />Каталог</button>
      {v2 ? (
        <Link href="/poisk/" className={`tb${on("/poisk/")}`}><I d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5" />Поиск</Link>
      ) : (
        <Link href="/tochki/" className={`tb${on("/tochki/")}`}><I d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5" />Точки</Link>
      )}
      <Link href="/korzina/" className={`tb${on("/korzina/")}`}><I d="M3 4h2l2.4 11h10.2L20 7H6.2M9 20a1 1 0 1 0 0-.01M17 20a1 1 0 1 0 0-.01" />Корзина{count > 0 && <span className="tb-n">{count}</span>}</Link>
      <a href={phoneHref} className="tb"><I d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />{call}</a>
    </nav>
  );
}
