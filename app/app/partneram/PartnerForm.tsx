"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { PARTNER_KINDS } from "@/lib/partners";
import { createPartnerLead, type LeadState } from "./actions";

/** Похоже на СПб или ближайшую Ленобласть — подсказку про фокус не усиливаем */
const SPB = /спб|петербург|питер|spb|peterburg|ленинград|лен\.?\s*обл|всеволожск|кудрово|мурино|янино|колпино|пушкин|петергоф|сестрорецк|гатчин/i;

/** Город: при вводе — подсказка «фокус на СПб, но открыты к сотрудничеству» (владелец 03.12) */
function CityField({ error }: { error?: string }) {
  const [focused, setFocused] = useState(false);
  const [v, setV] = useState("");
  const other = v.trim().length >= 3 && !SPB.test(v);
  return (
    <div className={`field${error ? " err" : ""}`}>
      <label htmlFor="pg">Город</label>
      <input id="pg" name="city" required maxLength={80} placeholder="Санкт-Петербург" value={v}
        onChange={(e) => setV(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} aria-describedby="pg-hint" />
      {(focused || v.trim() !== "") && (
        <span id="pg-hint" role="note" className={`city-hint${other ? " on" : ""}`}>
          {other ? "Мы работаем пока только в Санкт-Петербурге, но открыты к сотрудничеству — оставьте заявку, обсудим." : "Наш фокус сейчас — Санкт-Петербург, но мы открыты к сотрудничеству."}
        </span>
      )}
      {error && <span className="small err-text">{error}</span>}
    </div>
  );
}

export default function PartnerForm() {
  const [st, action, pending] = useActionState<LeadState, FormData>(createPartnerLead, { ok: false, message: "" });
  const e = st.errors ?? {};
  if (st.ok) return <div className="panel" role="status"><b>{st.message}</b></div>;
  const err = (k: string) => e[k] && <span className="small err-text">{e[k]}</span>;
  return (
    <form action={action} className="panel stack partner-form">
      <fieldset className={`field${e.kind ? " err" : ""}`}>
        <legend>Кто вы</legend>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {Object.entries(PARTNER_KINDS).map(([k, label]) => (
            <label key={k} className="chip-radio"><input type="radio" name="kind" value={k} required /> {label}</label>
          ))}
        </div>
        {err("kind")}
      </fieldset>
      <div className="form-grid">
        <div className={`field${e.name ? " err" : ""}`}><label htmlFor="pn">Имя</label><input id="pn" name="name" autoComplete="name" required maxLength={60} />{err("name")}</div>
        <div className={`field${e.phone ? " err" : ""}`}><label htmlFor="pt">Телефон</label><input id="pt" name="phone" type="tel" autoComplete="tel" required maxLength={30} />{err("phone")}</div>
        <div className="field"><label htmlFor="pc">Компания или название точки</label><input id="pc" name="company" autoComplete="organization" maxLength={120} /></div>
        <CityField error={e.city} />
        <div className="field"><label htmlFor="pp">Сколько точек или постов</label><input id="pp" name="points" maxLength={60} placeholder="например, 2 точки" /></div>
      </div>
      <div className="field"><label htmlFor="pm">Комментарий</label><textarea id="pm" name="comment" maxLength={500} placeholder="Какие шины чаще нужны, сколько комплектов в сезон" /></div>
      <input name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
      <label className="row small" style={{ gap: 8 }}><input type="checkbox" name="consent" required /> <span>Согласен на <Link href="/soglasie/" target="_blank">обработку персональных данных</Link> по <Link href="/politika/" target="_blank">политике</Link></span></label>
      {err("consent")}
      <div className="row">
        <button className="btn btn-primary" disabled={pending}>{pending ? "Отправляем…" : "Отправить заявку"}</button>
        {st.message && <span role="status" className="err-text">{st.message}</span>}
      </div>
    </form>
  );
}
