"use client";
import Link from "@/components/Link";
import { useActionState, useState } from "react";
import { PARTNER_FORMATS } from "@/lib/partners";
import type { partneram } from "@/lib/texts/pages/business";
import type { KeyOf } from "@/lib/texts/types";
import { createPartnerLead, type LeadState } from "./actions";

type T = Record<KeyOf<typeof partneram>, string>;

/** Похоже на СПб или ближайшую Ленобласть — подсказку про фокус не усиливаем */
const SPB = /спб|петербург|питер|spb|peterburg|ленинград|лен\.?\s*обл|всеволожск|кудрово|мурино|янино|колпино|пушкин|петергоф|сестрорецк|гатчин/i;

/** Точка и адрес: подсказка «фокус на СПб, но открыты к сотрудничеству» (владелец 03.12) */
function AddressField({ error, t }: { error?: string; t: T }) {
  const [focused, setFocused] = useState(false);
  const [v, setV] = useState("");
  const other = v.trim().length >= 6 && !SPB.test(v);
  return (
    <div className={`field${error ? " err" : ""}`}>
      <label htmlFor="pa">Точка и адрес</label>
      <input id="pa" name="address" required maxLength={160} placeholder="Шиномонтаж «Колесо», СПб, ул. Примерная, 1" value={v}
        onChange={(e) => setV(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} aria-describedby="pa-hint" />
      {(focused || v.trim() !== "") && (
        <span id="pa-hint" role="note" className={`city-hint${other ? " on" : ""}`}>
          {t[other ? "form.hintFar" : "form.hint"]}
        </span>
      )}
      {error && <span className="small err-text">{error}</span>}
    </div>
  );
}

export default function PartnerForm({ t }: { t: T }) {
  const [st, action, pending] = useActionState<LeadState, FormData>(createPartnerLead, { ok: false, message: "" });
  const e = st.errors ?? {};
  if (st.ok) return <div className="panel" role="status"><b>{st.message}</b></div>;
  const err = (k: string) => e[k] && <span className="small err-text">{e[k]}</span>;
  return (
    <form action={action} className="panel stack partner-form">
      <fieldset className={`field${e.format ? " err" : ""}`}>
        <legend>{t["form.legend"]}</legend>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {Object.entries(PARTNER_FORMATS).map(([k, label]) => (
            <label key={k} className="chip-radio"><input type="checkbox" name="format" value={k} /> {label}</label>
          ))}
        </div>
        {err("format")}
      </fieldset>
      <div className="form-grid">
        <div className={`field${e.name ? " err" : ""}`}><label htmlFor="pn">Имя</label><input id="pn" name="name" autoComplete="name" required maxLength={60} />{err("name")}</div>
        <div className={`field${e.phone ? " err" : ""}`}><label htmlFor="pt">Телефон</label><input id="pt" name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={30} />{err("phone")}</div>
      </div>
      <AddressField error={e.address} t={t} />
      <div className="field"><label htmlFor="pm">Комментарий <span className="muted small">— необязательно</span></label><textarea id="pm" name="comment" maxLength={500} placeholder={t["form.comment"]} /></div>
      <input name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
      <label className="cb-consent small"><input type="checkbox" name="consent" required /> <span>Согласен на <Link href="/soglasie/" target="_blank">обработку персональных данных</Link> по <Link href="/politika/" target="_blank">политике</Link></span></label>
      {err("consent")}
      <div className="row">
        <button className="btn btn-primary" disabled={pending}>{pending ? "Отправляем…" : t["form.btn"]}</button>
        {st.message && <span role="status" className="err-text">{st.message}</span>}
      </div>
    </form>
  );
}
