import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { bookingDays, getBookings, getOrders, getPoints } from "@/lib/store";
import { rub } from "@/lib/catalog";

export default async function AdminHome() {
  await requireAdmin();
  const [points, bookings, orders] = await Promise.all([getPoints(), getBookings(), getOrders()]);
  const today = bookingDays(1).days[0];
  const newOrders = orders.filter((o) => o.status === "new");
  return (
    <>
      <h1>Сводка</h1>
      <div className="adm-stats">
        <div><span className="small muted">Новые заказы</span><b>{newOrders.length}</b></div>
        <div><span className="small muted">Записи на сегодня</span><b>{bookings.filter((b) => b.date === today && b.status !== "cancelled").length}</b></div>
        <div><span className="small muted">Новые записи</span><b>{bookings.filter((b) => b.status === "new").length}</b></div>
        <div><span className="small muted">Активных точек</span><b>{points.filter((p) => p.active).length}</b></div>
      </div>
      <h2>Последние заказы</h2>
      <table className="t num">
        <thead><tr><th>№</th><th>Когда</th><th>Клиент</th><th>Точка</th><th>Сумма</th><th>Статус</th></tr></thead>
        <tbody>{orders.slice(-10).reverse().map((o) => (
          <tr key={o.id}><td>{o.id}</td><td>{new Date(o.createdAt).toLocaleString("ru-RU")}</td><td>{o.name}<br /><span className="muted">{o.phone}</span></td><td>{points.find((p) => p.id === o.pointId)?.name}</td><td>{rub(o.total)}</td><td>{o.status}</td></tr>
        ))}</tbody>
      </table>
      {!orders.length && <p className="muted" style={{ marginTop: 12 }}>Заказов пока нет.</p>}
      <p style={{ marginTop: 16 }}><Link href="/admin/zakazy/">Все заказы →</Link></p>
    </>
  );
}
