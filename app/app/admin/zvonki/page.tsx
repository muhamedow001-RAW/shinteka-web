import { requireAdmin } from "@/lib/auth";
import { getCallbacks } from "@/lib/store";
import { CALLBACK_STATUS, CALLBACK_WHEN } from "@/lib/callbacks";
import CallbackStatus from "./CallbackStatus";

const msk = (iso: string) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default async function AdminCalls() {
  await requireAdmin();
  const list = (await getCallbacks()).slice().reverse();
  const fresh = list.filter((c) => c.status === "new").length;
  return (
    <>
      <h1>Заявки на звонок</h1>
      <p className="muted" style={{ marginBottom: 16 }}>
        Кнопка «Перезвоните мне» и ночное окно (с 22:00 до 9:00 звонки с сайта не идут — клиент оставляет заявку). Новых: <b>{fresh}</b>.
        О каждой заявке приходит уведомление в Telegram; при подключённом Tires Sync заявка становится задачей менеджеру в панели.
      </p>
      <table className="t">
        <thead><tr><th>№, когда</th><th>Клиент</th><th>Вопрос</th><th>Когда удобно</th><th>Статус</th></tr></thead>
        <tbody>{list.map((c) => (
          <tr key={c.id} id={`call-${c.id}`}>
            <td><b>{c.id}</b><div className="small muted">{msk(c.createdAt)} МСК{c.night ? " · ночью" : ""}</div>{c.tsId && <div className="small muted">задача TS №{c.tsId}</div>}</td>
            <td>{c.name || <span className="muted">без имени</span>}<div><a href={`tel:${c.phone}`} data-allow-night>{c.phone}</a></div>{c.page && <div className="small muted">со страницы {c.page}</div>}</td>
            <td className="small">{c.comment ? `«${c.comment}»` : <span className="muted">—</span>}</td>
            <td className="small">{CALLBACK_WHEN[c.when]}</td>
            <td><CallbackStatus id={c.id} value={c.status} /></td>
          </tr>
        ))}</tbody>
      </table>
      {!list.length && <p className="muted" style={{ marginTop: 12 }}>Заявок пока нет.</p>}
      <p className="small muted" style={{ marginTop: 12 }}>Статусы: {Object.values(CALLBACK_STATUS).join(" · ")}.</p>
    </>
  );
}
