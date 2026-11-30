"use client";
import { useActionState, useEffect, useState } from "react";
import { createBooking, getBusy, type FormState } from "@/app/actions";

interface P { id: string; name: string; address: string; hours: string }
const TIMES = Array.from({ length: 12 }, (_, i) => `${String(9 + i).padStart(2, "0")}:00`);

export default function BookingForm({ points, initialPoint, days, nowHour }: { points: P[]; initialPoint?: string; days: string[]; nowHour: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createBooking, { ok: false, message: "" });
  const [pointId, setPoint] = useState(initialPoint ?? points[0]?.id ?? "");
  const [date, setDate] = useState(days[0]);
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState<string[]>([]);
  useEffect(() => { let on = true; getBusy(pointId, date).then((b) => on && setBusy(b)); return () => { on = false; }; }, [pointId, date, state.ok]);
  const past = (t: string) => date === days[0] && +t.slice(0, 2) <= nowHour;
  const err = state.errors ?? {};

  if (state.ok) return <div className="ok-box" role="status"><b>Готово.</b> {state.message}</div>;

  return (
    <form action={action} className="stack" style={{ gap: 24 }}>
      <fieldset className="bk-step">
        <legend><i>1</i> Точка</legend>
        <div className="grid-3">
          {points.map((p) => (
            <label key={p.id} className={`bk-point${pointId === p.id ? " on" : ""}`}>
              <input type="radio" name="pointId" value={p.id} checked={pointId === p.id} onChange={() => { setPoint(p.id); setTime(""); }} />
              <b>{p.name}</b><span className="small muted">{p.address}</span><span className="small muted">{p.hours}</span>
            </label>
          ))}
        </div>
        {err.pointId && <p className="small" style={{ color: "var(--c-error)" }}>{err.pointId}</p>}
      </fieldset>

      <fieldset className="bk-step">
        <legend><i>2</i> Дата и время</legend>
        <div className="bk-days">
          {days.map((d) => {
            const dt = new Date(d);
            return (
              <button type="button" key={d} className={`bk-day${d === date ? " on" : ""}`} onClick={() => { setDate(d); setTime(""); }}>
                <span className="small">{dt.toLocaleDateString("ru-RU", { weekday: "short" })}</span><b>{dt.getDate()}</b>
              </button>
            );
          })}
        </div>
        <input type="hidden" name="date" value={date} />
        <div className="bk-slots" role="radiogroup" aria-label="Время">
          {TIMES.map((t) => {
            const off = busy.includes(t) || past(t);
            return <button type="button" key={t} className={`slot${time === t ? " on" : ""}`} disabled={off} aria-pressed={time === t} onClick={() => setTime(t)}>{t}</button>;
          })}
        </div>
        <input type="hidden" name="time" value={time} />
        {err.time && <p className="small" style={{ color: "var(--c-error)" }}>{err.time}</p>}
        {err.date && <p className="small" style={{ color: "var(--c-error)" }}>{err.date}</p>}
      </fieldset>

      <fieldset className="bk-step">
        <legend><i>3</i> Контакты</legend>
        <div className="grid-2">
          <div className={`field${err.name ? " err" : ""}`}><label htmlFor="bn">Имя</label><input id="bn" name="name" autoComplete="name" required maxLength={60} />{err.name && <div className="msg">{err.name}</div>}</div>
          <div className={`field${err.phone ? " err" : ""}`}><label htmlFor="bp">Телефон</label><input id="bp" name="phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+7 (9__) ___-__-__" required maxLength={30} />{err.phone && <div className="msg">{err.phone}</div>}</div>
          <div className="field"><label htmlFor="bc">Автомобиль (необязательно)</label><input id="bc" name="car" maxLength={80} placeholder="Kia Rio" /></div>
          <div className="field"><label htmlFor="bd">Диаметр колёс</label><select id="bd" name="diameter" defaultValue=""><option value="">Не знаю</option>{[13,14,15,16,17,18,19,20,21,22].map((d) => <option key={d} value={d}>R{d}</option>)}</select></div>
        </div>
        <input name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
        <label className="row small" style={{ marginTop: 16, gap: 8 }}><input type="checkbox" name="consent" required /> Согласен на обработку персональных данных для записи</label>
        {err.consent && <p className="small" style={{ color: "var(--c-error)" }}>{err.consent}</p>}
      </fieldset>

      {state.message && !state.ok && <p role="alert" style={{ color: "var(--c-error)" }}>{state.message}</p>}
      <div><button className="btn btn-primary" type="submit" disabled={pending || !time}>{pending ? "Записываем…" : time ? `Записаться на ${time}` : "Выберите время"}</button></div>
    </form>
  );
}
