import type { Metadata } from "next";
import { isAdmin } from "@/lib/auth";
import { brandsInStock, sizesList, filterPath, sizeLabel } from "@/lib/catalog";
import { getCallbacks, getLeads, getOrders } from "@/lib/store";
import { readCatalogFile } from "@/lib/sync/catalog";
import { getJournal } from "@/lib/sync/events";
import { isStale, readStockAt } from "@/lib/sync/freshness";
import { listArticles } from "@/lib/content";
import { logout } from "./actions";
import AdminShell, { type SystemStatus } from "./_shell/AdminShell";
import type { SearchEntry } from "./_shell/CommandPalette";
import "./admin.css";

export const metadata: Metadata = { title: "Админка", robots: { index: false, follow: false } };

const ago = (iso: string) => {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (!Number.isFinite(min)) return "";
  if (min < 1) return "только что";
  if (min < 60) return `${min} мин назад`;
  if (min < 48 * 60) return `${Math.round(min / 60)} ч назад`;
  return `${Math.round(min / 1440)} дн назад`;
};

/** Статус внизу меню: когда был последний обмен с Tires Sync и не упал ли он */
async function systemStatus(): Promise<SystemStatus> {
  if (process.env.CATALOG_SOURCE !== "ts") return { ok: true, text: "Каталог: демо-данные" };
  const [file, journal, stockAt] = await Promise.all([readCatalogFile(), getJournal(), readStockAt()]);
  const last = [...journal].reverse().find((e) => e.kind === "sync" || (e.kind === "error" && /sync/i.test(e.type)));
  const at = file.deltaAt || file.fullAt;
  if (last?.kind === "error") return { ok: false, text: `Tires Sync: ошибка обмена ${ago(last.at)}` };
  if (!at) return { ok: false, text: "Tires Sync: обмена ещё не было" };
  if (stockAt && isStale(stockAt)) return { ok: false, text: `Остатки в Tires Sync обновлялись ${ago(stockAt)}` };
  const stale = Date.now() - Date.parse(at) > 60 * 60e3; // обмен раз в 15 мин — час без обмена уже повод проверить
  return { ok: !stale, text: `Tires Sync: обмен ${ago(at)}` };
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // не вошёл — только страница входа, без меню
  if (!(await isAdmin())) return <main className="adm-login-wrap">{children}</main>;

  const [orders, leads, calls, status, articles] = await Promise.all([getOrders(), getLeads(), getCallbacks(), systemStatus(), listArticles()]);
  // счётчики новых — чтобы заказ или заявка не потерялись
  const badges = {
    orders: orders.filter((o) => o.status === "new").length,
    calls: calls.filter((c) => c.status === "new").length,
    leads: leads.filter((l) => l.status === "new").length,
    articles: articles.filter((a) => a.status === "draft").length, // черновики ждут одобрения
  };
  // индекс для Ctrl+K: последние 300 заказов и заявок, бренды и размеры каталога (только для вошедшего админа)
  const index: SearchEntry[] = [
    ...orders.slice(-300).reverse().map((o) => ({ kind: "order" as const, label: `${o.id} · ${o.name}`, hint: `${o.total.toLocaleString("ru-RU")} ₽ · ${new Date(o.createdAt).toLocaleDateString("ru-RU")}`, href: `/admin/zakazy/#order-${o.id}`, text: `${o.id} ${o.name} ${o.phone}` })),
    ...calls.slice(-300).reverse().map((c) => ({ kind: "call" as const, label: `${c.name || "Без имени"} · ${c.phone}`, hint: new Date(c.createdAt).toLocaleDateString("ru-RU"), href: `/admin/zvonki/#call-${c.id}`, text: `${c.name ?? ""} ${c.phone} ${c.comment ?? ""}` })),
    ...leads.slice(-300).reverse().map((l) => ({ kind: "lead" as const, label: `${l.name} · ${l.phone}`, hint: l.address, href: `/admin/partnery/#lead-${l.id}`, text: `${l.name} ${l.phone} ${l.address ?? ""}` })),
    ...brandsInStock().map((b) => ({ kind: "brand" as const, label: b.name, hint: "описание", href: `/admin/brendy/#brand-${b.slug}`, text: `${b.name} ${b.slug}` })),
    ...sizesList().map((s) => ({ kind: "size" as const, label: `Шины ${sizeLabel(s)}`, hint: "на сайте", href: filterPath({ width: s.width, profile: s.profile, diameter: s.diameter }), external: true, text: `${sizeLabel(s)} ${s.width} ${s.profile} ${s.diameter} ${s.width}${s.profile}${s.diameter}` })),
  ];

  return (
    <AdminShell badges={badges} status={status} index={index} logout={logout}>
      {children}
    </AdminShell>
  );
}
