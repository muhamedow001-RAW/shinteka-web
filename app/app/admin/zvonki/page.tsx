import { requireAdmin } from "@/lib/auth";
import { getCallbacks } from "@/lib/store";
import { CALLBACK_STATUS, CALLBACK_WHEN, isCallbackStatus } from "@/lib/callbacks";
import { countBy, orderMatches } from "@/lib/admin-stats";
import QuickStatus from "../_shell/QuickStatus";
import ListFilters from "../_shell/ListFilters";

const msk = (iso: string) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default async function AdminCalls({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = isCallbackStatus(sp.status) ? sp.status : undefined;
  const q = (sp.q ?? "").slice(0, 60);
  const all = (await getCallbacks()).slice().reverse();
  const found = all.filter((c) => orderMatches({ id: c.id, name: `${c.name ?? ""} ${c.comment ?? ""}`, phone: c.phone }, q));
  const list = found.filter((c) => !status || c.status === status);
  const fresh = all.filter((c) => c.status === "new").length;
  return (
    <>
      <h1>Заявки на звонок</h1>
      <p className="muted" style={{ marginBottom: 16 }}>
        Кнопка «Перезвоните мне» и ночное окно (с 22:00 до 9:00 звонки с сайта не идут — клиент оставляет заявку). Новых: <b>{fresh}</b>.
        О каждой заявке приходит уведомление в Telegram; при подключённом Tires Sync заявка становится задачей менеджеру в панели.
      </p>
      <ListFilters base="/admin/zvonki/" status={status} q={q} options={CALLBACK_STATUS} counts={countBy(found)} total={found.length} placeholder="Имя, телефон или вопрос" />
      <div className="table-scroll">
      <table className="t">
        <thead><tr><th>№, когда</th><th>Клиент</th><th>Вопрос</th><th>Когда удобно</th><th>Статус</th></tr></thead>
        <tbody>{list.map((c) => (
          <tr key={c.id} id={`call-${c.id}`}>
            <td><b>{c.id}</b><div className="small muted">{msk(c.createdAt)} МСК{c.night ? " · ночью" : ""}</div>{c.tsId && <div className="small muted">задача TS №{c.tsId}</div>}</td>
            <td>{c.name || <span className="muted">без имени</span>}<div><a href={`tel:${c.phone}`} data-allow-night>{c.phone}</a></div>{c.page && <div className="small muted">со страницы {c.page}</div>}</td>
            <td className="small">{c.comment ? `«${c.comment}»` : <span className="muted">—</span>}</td>
            <td className="small">{CALLBACK_WHEN[c.when]}</td>
            <td><QuickStatus kind="call" id={c.id} value={c.status} options={CALLBACK_STATUS} quick={c.status === "new" ? [{ to: "called", label: "Перезвонили" }, { to: "missed", label: "Не дозвонились" }] : c.status === "missed" ? [{ to: "called", label: "Перезвонили" }] : []} /></td>
          </tr>
        ))}</tbody>
      </table>
      </div>
      {!list.length && <p className="muted" style={{ marginTop: 12 }}>{all.length ? "По этому фильтру заявок нет." : "Заявок пока нет."}</p>}
      <p className="small muted" style={{ marginTop: 12 }}>Статусы: {Object.values(CALLBACK_STATUS).join(" · ")}.</p>
    </>
  );
}
