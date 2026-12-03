"use client";
import Link from "next/link";
import { useActionState } from "react";
import { PARTNER_KINDS } from "@/lib/partners";
import { createPartnerLead, type LeadState } from "./actions";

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
        <div className={`field${e.city ? " err" : ""}`}><label htmlFor="pg">Город</label><input id="pg" name="city" required maxLength={80} placeholder="Санкт-Петербург" />{err("city")}</div>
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
