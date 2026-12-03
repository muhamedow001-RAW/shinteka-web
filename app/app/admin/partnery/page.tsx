import { requireAdmin } from "@/lib/auth";
import { getLeads } from "@/lib/store";
import { PARTNER_KINDS } from "@/lib/partners";
import LeadStatus from "./LeadStatus";
import TermsForm from "./TermsForm";

export default async function AdminPartners() {
  await requireAdmin();
  const leads = (await getLeads()).slice().reverse();
  return (
    <>
      <h1>Партнёры: заявки</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Заявки со страницы «Партнёрам» (/partneram/): шиномонтажи, мастера, продавцы шин. После звонка отметьте статус и задайте условия: скидку от розничной цены (на сайте обещано «до 17%», минимальный заказ 1–2 комплекта), куда возить. Доступ к панели заводится в Tires Sync.</p>
      <table className="t">
        <thead><tr><th>№, когда</th><th>Кто</th><th>Контакт</th><th>Точки, комментарий</th><th>Статус</th></tr></thead>
        <tbody>{leads.map((l) => [
          <tr key={l.id}>
            <td><b>{l.id}</b><div className="small muted">{new Date(l.createdAt).toLocaleString("ru-RU")}</div></td>
            <td>{PARTNER_KINDS[l.kind]}{l.company && <div className="small">{l.company}</div>}<div className="small muted">{l.city}</div></td>
            <td>{l.name}<div><a href={`tel:${l.phone}`}>{l.phone}</a></div></td>
            <td className="small">{l.points && <div>{l.points}</div>}{l.comment && <div className="muted">«{l.comment}»</div>}</td>
            <td><LeadStatus id={l.id} value={l.status} /></td>
          </tr>,
          <tr key={`${l.id}-t`} className="terms-row"><td colSpan={5}><TermsForm id={l.id} terms={l.terms} /></td></tr>,
        ])}</tbody>
      </table>
      {!leads.length && <p className="muted" style={{ marginTop: 12 }}>Заявок пока нет.</p>}
    </>
  );
}
