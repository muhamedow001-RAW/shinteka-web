import { requireAdmin } from "@/lib/auth";
import { getBookings, getPoints } from "@/lib/store";
import StatusSelect from "../StatusSelect";

export default async function AdminBookings({ searchParams }: { searchParams: Promise<{ point?: string }> }) {
  await requireAdmin();
  const [list, points] = await Promise.all([getBookings(), getPoints()]);
  const { point } = await searchParams;
  const rows = list.filter((b) => !point || b.pointId === point).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return (
    <>
      <h1>Записи на шиномонтаж</h1>
      <div className="row" style={{ marginBottom: 16 }}>
        <a className={`chip${!point ? " on" : ""}`} href="/admin/zapisi/">Все</a>
        {points.map((p) => <a key={p.id} className={`chip${point === p.id ? " on" : ""}`} href={`/admin/zapisi/?point=${p.id}`}>{p.name}</a>)}
      </div>
      <table className="t num">
        <thead><tr><th>Дата, время</th><th>Точка</th><th>Клиент</th><th>Авто, R</th><th>Статус</th></tr></thead>
        <tbody>{rows.map((b) => (
          <tr key={b.id}>
            <td><b>{new Date(b.date).toLocaleDateString("ru-RU", { day: "numeric", month: "short", weekday: "short" })}</b> {b.time}<div className="small muted">{b.id}</div></td>
            <td>{points.find((p) => p.id === b.pointId)?.name ?? b.pointId}</td>
            <td>{b.name}<div><a href={`tel:${b.phone}`}>{b.phone}</a></div></td>
            <td>{b.car ?? "—"}{b.diameter ? `, R${b.diameter}` : ""}</td>
            <td><StatusSelect kind="booking" id={b.id} value={b.status} /></td>
          </tr>
        ))}</tbody>
      </table>
      {!rows.length && <p className="muted" style={{ marginTop: 12 }}>Записей нет.</p>}
    </>
  );
}
