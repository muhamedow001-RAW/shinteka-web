import type { Metadata } from "next";
import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { getCallbacks, getLeads, getOrders } from "@/lib/store";
import { logout } from "./actions";
import "./admin.css";

export const metadata: Metadata = { title: "Админка", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ok = await isAdmin();
  // счётчики новых — чтобы заказ или заявка не потерялись
  const [orders, leads, calls] = ok ? await Promise.all([getOrders(), getLeads(), getCallbacks()]) : [[], [], []];
  const newCalls = calls.filter((c) => c.status === "new").length;
  const newOrders = orders.filter((o) => o.status === "new").length;
  const newLeads = leads.filter((l) => l.status === "new").length;
  return (
    <div className="wrap adm">
      {ok && (
        <nav className="adm-nav" aria-label="Админка">
          <Link href="/admin/">Сводка</Link>
          <Link href="/admin/glavnaya/">Главная</Link>
          <Link href="/admin/brendy/">Бренды</Link>
          <Link href="/admin/tochki/">Точки</Link>
          <Link href="/admin/ceny/">Цены</Link>
          <Link href="/admin/dostavka/">Доставка</Link>
          <Link href="/admin/zakazy/">Заказы{newOrders > 0 && <span className="adm-badge" aria-label={`новых: ${newOrders}`}>{newOrders}</span>}</Link>
          <Link href="/admin/zvonki/">Звонки{newCalls > 0 && <span className="adm-badge" aria-label={`новых: ${newCalls}`}>{newCalls}</span>}</Link>
          <Link href="/admin/partnery/">Партнёры{newLeads > 0 && <span className="adm-badge" aria-label={`новых: ${newLeads}`}>{newLeads}</span>}</Link>
          <Link href="/admin/integracii/">Интеграции</Link>
          <Link href="/admin/rekvizity/">Реквизиты</Link>
          <Link href="/admin/stati/">Статьи</Link>
          <form action={logout} style={{ marginLeft: "auto" }}><button className="btn btn-quiet btn-sm">Выйти</button></form>
        </nav>
      )}
      {children}
    </div>
  );
}
