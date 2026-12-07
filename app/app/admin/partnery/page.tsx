import { requireAdmin } from "@/lib/auth";
import { getLeads } from "@/lib/store";
import { LEAD_STATUS, PARTNER_FORMATS, PARTNER_KINDS, isLeadStatus } from "@/lib/partners";
import { countBy, orderMatches } from "@/lib/admin-stats";
import QuickStatus from "../_shell/QuickStatus";
import ListFilters from "../_shell/ListFilters";

export default async function AdminPartners({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = isLeadStatus(sp.status) ? sp.status : undefined;
  const q = (sp.q ?? "").slice(0, 60);
  const all = (await getLeads()).slice().reverse();
  const found = all.filter((l) => orderMatches({ id: l.id, name: `${l.name} ${l.address ?? ""} ${l.company ?? ""}`, phone: l.phone }, q));
  const leads = found.filter((l) => !status || l.status === status);
  return (
    <>
      <h1>Партнёры: заявки</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Заявки со страницы «Партнёрам» (/partneram/): форматы «Продаю без склада», «Пункт выдачи», «Передаю клиентов» (можно несколько). При подключённом Tires Sync заявка уходит лидом в «B2B-клиенты». После звонка отметьте статус; условия и кабинет партнёра заводятся в Tires Sync.</p>
      <ListFilters base="/admin/partnery/" status={status} q={q} options={LEAD_STATUS} counts={countBy(found)} total={found.length} placeholder="Имя, телефон или адрес точки" />
      <div className="table-scroll">
      <table className="t">
        <thead><tr><th>№, когда</th><th>Формат</th><th>Контакт</th><th>Точка, комментарий</th><th>Статус</th></tr></thead>
        <tbody>{leads.map((l) => [
          <tr key={l.id} id={`lead-${l.id}`}>
            <td><b>{l.id}</b><div className="small muted">{new Date(l.createdAt).toLocaleString("ru-RU", { timeZone: "Europe/Moscow" })}</div>{l.tsId && <div className="small muted">лид TS №{l.tsId}</div>}</td>
            <td>{l.formats?.length ? l.formats.map((f) => <div key={f}>{PARTNER_FORMATS[f]}</div>) : l.kind ? PARTNER_KINDS[l.kind] : "—"}{l.company && <div className="small">{l.company}</div>}{l.city && <div className="small muted">{l.city}</div>}</td>
            <td>{l.name}<div><a href={`tel:${l.phone}`}>{l.phone}</a></div></td>
            <td className="small">{l.address && <div>{l.address}</div>}{l.points && <div>{l.points}</div>}{l.comment && <div className="muted">«{l.comment}»</div>}</td>
            <td><QuickStatus kind="lead" id={l.id} value={l.status} options={LEAD_STATUS} quick={l.status === "new" ? [{ to: "contacted", label: "Связались" }] : l.status === "contacted" ? [{ to: "approved", label: "Подключён" }] : []} /></td>
          </tr>
        ])}</tbody>
      </table>
      </div>
      {!leads.length && <p className="muted" style={{ marginTop: 12 }}>{all.length ? "По этому фильтру заявок нет." : "Заявок пока нет."}</p>}
    </>
  );
}
