import { requireAdmin } from "@/lib/auth";
import { getOrders, getPoints } from "@/lib/store";
import { catalog, rub, sizeLabel } from "@/lib/catalog";
import StatusSelect from "../StatusSelect";
import { catalogSource, getTsOrderState } from "@/lib/sync";
import { CUSTOMER_LABEL, customerStatus, mskTime, type CustomerStatus } from "@/lib/order-status";
import { orderPath } from "@/lib/order-notify";
import CalledButton from "./CalledButton";

const CH: Record<string, string> = { sms: "SMS", tg: "Telegram", max: "Макс", call: "Звонок менеджера" };

export default async function AdminOrders() {
  await requireAdmin();
  const [orders, points] = await Promise.all([getOrders(), getPoints()]);
  const ts = catalogSource() === "ts" ? new Map(await Promise.all(orders.map(async (o) => [o.id, await getTsOrderState(o.id)] as const))) : null;
  return (
    <>
      <h1>Заказы</h1>
      <p className="muted" style={{ marginBottom: 16 }}>После подключения Tires Sync заказы уходят туда автоматически, статусы приходят обратно. Покупатель видит статус на странице заказа (ссылка «Страница клиента»), подписавшимся приходят сообщения в Telegram / Макс, SMS — на шагах «Принят», «Готов к выдаче», «Передан в доставку», «Отменён». Когда заказ на точке и клиенту позвонили — нажмите «Позвонили».</p>
      <table className="t num">
        <thead><tr><th>№, когда</th><th>Клиент</th><th>Состав</th><th>Точка</th><th>Сумма</th><th>Статус</th><th>Клиент видит / уведомления</th></tr></thead>
        <tbody>{orders.slice().reverse().map((o) => (
          <tr key={o.id} id={`order-${o.id}`}>
            <td><b>{o.id}</b><div className="small muted">{mskTime(o.createdAt)}</div>{o.token && <div className="small"><a href={orderPath(o)} target="_blank" rel="noopener">Страница клиента</a></div>}</td>
            <td>{o.name}<div><a href={`tel:${o.phone}`}>{o.phone}</a></div>{o.comment && <div className="small muted">«{o.comment}»</div>}</td>
            <td>{o.lines.map((l) => { const t = catalog().find((x) => x.id === l.tireId); return <div key={l.tireId}>{t ? `${t.brand} ${t.model} ${sizeLabel(t)}` : l.tireId} × {l.qty} · {rub(l.price)}</div>; })}{o.withMounting && <div className="small">+ {o.mountingService === "assemble" ? "сборка колёс" : "шиномонтаж"} {rub(o.mountingPrice)}</div>}{o.delivery && <div className="small">+ доставка, {o.delivery.zoneName} {rub(o.delivery.price)}: {o.delivery.address}</div>}</td>
            <td>{points.find((p) => p.id === o.pointId)?.name ?? o.pointId}</td>
            <td><b>{rub(o.total)}</b></td>
            <td><StatusSelect kind="order" id={o.id} value={o.status} />{ts && (() => { const st = ts.get(o.id); return <div className="small muted" style={{ marginTop: 4 }}>TS: {st ? `${st.link}${st.tsId ? ` #${st.tsId}` : ""}${st.stageName ? ` · ${st.stageName}` : ""}` : "не передан"}</div>; })()}</td>
            <td className="small">{(() => {
              const cur: CustomerStatus = customerStatus(o.status, ts?.get(o.id)?.status);
              return <>
                <b>{CUSTOMER_LABEL[cur]}</b>
                {(o.history ?? []).map((h, i) => <div key={i} className="muted">{CUSTOMER_LABEL[h.s]} — {mskTime(h.at)}</div>)}
                {(() => {
                  // свой журнал + отметки из панели TS (звонок менеджера и т. п.), без повторов
                  const own = (o.notices ?? []).map((n) => ({ ch: n.ch, s: n.s, ok: n.ok, at: n.at, from: "" }));
                  const fromTs = (ts?.get(o.id)?.order?.notices ?? []).filter((n) => !own.some((x) => x.ch === n.channel && x.at === n.at)).map((n) => ({ ch: n.channel, s: n.status, ok: n.delivered, at: n.at, from: " (TS)" }));
                  return [...own, ...fromTs].sort((a, b) => a.at.localeCompare(b.at)).map((n, i) => <div key={`n${i}`}>{n.ok ? "✓" : "✗"} {CH[n.ch] ?? n.ch}{n.s ? ` · ${CUSTOMER_LABEL[n.s as CustomerStatus] ?? n.s}` : ""} — {mskTime(n.at)}{n.from}</div>);
                })()}
                {o.subs?.tg || o.subs?.max ? <div className="muted">Следит: {[o.subs.tg && "Telegram", o.subs.max && "Макс"].filter(Boolean).join(", ")}</div> : null}
                <CalledButton id={o.id} />
              </>;
            })()}</td>
          </tr>
        ))}</tbody>
      </table>
      {!orders.length && <p className="muted" style={{ marginTop: 12 }}>Заказов пока нет.</p>}
    </>
  );
}
