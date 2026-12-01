import { requireAdmin } from "@/lib/auth";
import { getOrders, getPoints } from "@/lib/store";
import { CATALOG, rub, sizeLabel } from "@/lib/catalog";
import StatusSelect from "../StatusSelect";
import { catalogSource, getTsOrderState } from "@/lib/sync";

export default async function AdminOrders() {
  await requireAdmin();
  const [orders, points] = await Promise.all([getOrders(), getPoints()]);
  const ts = catalogSource() === "ts" ? new Map(await Promise.all(orders.map(async (o) => [o.id, await getTsOrderState(o.id)] as const))) : null;
  return (
    <>
      <h1>Заказы</h1>
      <p className="muted" style={{ marginBottom: 16 }}>После подключения Tires Sync заказы уходят туда автоматически, статусы приходят обратно (docs/integration-tires-sync.md).</p>
      <table className="t num">
        <thead><tr><th>№, когда</th><th>Клиент</th><th>Состав</th><th>Точка</th><th>Сумма</th><th>Статус</th></tr></thead>
        <tbody>{orders.slice().reverse().map((o) => (
          <tr key={o.id}>
            <td><b>{o.id}</b><div className="small muted">{new Date(o.createdAt).toLocaleString("ru-RU")}</div></td>
            <td>{o.name}<div><a href={`tel:${o.phone}`}>{o.phone}</a></div>{o.comment && <div className="small muted">«{o.comment}»</div>}</td>
            <td>{o.lines.map((l) => { const t = CATALOG.find((x) => x.id === l.tireId); return <div key={l.tireId}>{t ? `${t.brand} ${t.model} ${sizeLabel(t)}` : l.tireId} × {l.qty} · {rub(l.price)}</div>; })}{o.withMounting && <div className="small">+ {o.mountingService === "assemble" ? "сборка колёс" : "шиномонтаж"} {rub(o.mountingPrice)}</div>}{o.delivery && <div className="small">+ доставка, {o.delivery.zoneName} {rub(o.delivery.price)}: {o.delivery.address}</div>}</td>
            <td>{points.find((p) => p.id === o.pointId)?.name ?? o.pointId}</td>
            <td><b>{rub(o.total)}</b></td>
            <td><StatusSelect kind="order" id={o.id} value={o.status} />{ts && (() => { const st = ts.get(o.id); return <div className="small muted" style={{ marginTop: 4 }}>TS: {st ? `${st.link}${st.tsId ? ` #${st.tsId}` : ""}${st.stageName ? ` · ${st.stageName}` : ""}` : "не передан"}</div>; })()}</td>
          </tr>
        ))}</tbody>
      </table>
      {!orders.length && <p className="muted" style={{ marginTop: 12 }}>Заказов пока нет.</p>}
    </>
  );
}
