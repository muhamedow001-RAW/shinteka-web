import { requireAdmin } from "@/lib/auth";
import { getLeads } from "@/lib/store";
import { PARTNER_FORMATS, PARTNER_KINDS } from "@/lib/partners";
import LeadStatus from "./LeadStatus";

export default async function AdminPartners() {
  await requireAdmin();
  const leads = (await getLeads()).slice().reverse();
  return (
    <>
      <h1>Партнёры: заявки</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Заявки со страницы «Партнёрам» (/partneram/): форматы «Продаю без склада», «Пункт выдачи», «Передаю клиентов» (можно несколько). При подключённом Tires Sync заявка уходит лидом в «B2B-клиенты». После звонка отметьте статус; условия и кабинет партнёра заводятся в Tires Sync.</p>
      <table className="t">
        <thead><tr><th>№, когда</th><th>Формат</th><th>Контакт</th><th>Точка, комментарий</th><th>Статус</th></tr></thead>
        <tbody>{leads.map((l) => [
          <tr key={l.id} id={`lead-${l.id}`}>
            <td><b>{l.id}</b><div className="small muted">{new Date(l.createdAt).toLocaleString("ru-RU", { timeZone: "Europe/Moscow" })}</div>{l.tsId && <div className="small muted">лид TS №{l.tsId}</div>}</td>
            <td>{l.formats?.length ? l.formats.map((f) => <div key={f}>{PARTNER_FORMATS[f]}</div>) : l.kind ? PARTNER_KINDS[l.kind] : "—"}{l.company && <div className="small">{l.company}</div>}{l.city && <div className="small muted">{l.city}</div>}</td>
            <td>{l.name}<div><a href={`tel:${l.phone}`}>{l.phone}</a></div></td>
            <td className="small">{l.address && <div>{l.address}</div>}{l.points && <div>{l.points}</div>}{l.comment && <div className="muted">«{l.comment}»</div>}</td>
            <td><LeadStatus id={l.id} value={l.status} /></td>
          </tr>
        ])}</tbody>
      </table>
      {!leads.length && <p className="muted" style={{ marginTop: 12 }}>Заявок пока нет.</p>}
    </>
  );
}
