"use client";
import { useActionState } from "react";
import { DELIVERY, MAX_DISCOUNT, type PartnerTerms } from "@/lib/partners";
import { saveLeadTerms } from "../actions";

/** Индивидуальные условия партнёра: скидка от розничной цены, куда возим, заметка */
export default function TermsForm({ id, terms }: { id: string; terms?: PartnerTerms }) {
  const [st, action, pending] = useActionState(saveLeadTerms.bind(null, id), { ok: true, message: "" });
  return (
    <form action={action} className="terms-form">
      <label className="small">Скидка, %<input name="discount" type="number" min={0} max={MAX_DISCOUNT} step={0.5} defaultValue={terms?.discount ?? ""} placeholder="до 17" required /></label>
      <label className="small">Доставка<select name="delivery" defaultValue={terms?.delivery ?? "point"}>{Object.entries(DELIVERY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="small terms-note">Заметка<input name="note" maxLength={300} defaultValue={terms?.note ?? ""} placeholder="объём, регулярность, договорённости" /></label>
      <button className="btn btn-quiet btn-sm" disabled={pending}>{pending ? "…" : "Сохранить"}</button>
      {st.message && <span role="status" className={`small ${st.ok ? "muted" : "err-text"}`}>{st.message}</span>}
    </form>
  );
}
