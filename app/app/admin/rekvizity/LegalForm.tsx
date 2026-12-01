"use client";
import { useActionState } from "react";
import type { Legal, LegalErrors } from "@/lib/legal";
import { saveLegalForm, type LegalState } from "./actions";

const F = ({ name, label, hint, placeholder, v, e }: { name: keyof Legal; label: string; hint: string; placeholder?: string; v: Legal; e: LegalErrors }) => (
  <div className={`field${e[name] ? " err" : ""}`}>
    <label htmlFor={`l-${name}`}>{label}</label>
    <input id={`l-${name}`} name={name} defaultValue={v[name]} placeholder={placeholder} autoComplete="off" />
    <span className="small muted">{hint}</span>
    {e[name] && <span className="small err-text">{e[name]}</span>}
  </div>
);

export default function LegalForm({ saved }: { saved: Legal }) {
  const [st, action, pending] = useActionState<LegalState, FormData>(saveLegalForm, { ok: true, message: "" });
  const p = { v: st.values ?? saved, e: st.errors ?? {} };
  return (
    <form key={st.n ?? 0} action={action} className="stack">
      <section className="panel stack">
        <div className="adm-form">
          <F {...p} name="operator" label="Оператор (кто продаёт)" hint="Как в выписке: «ИП Фамилия Имя Отчество» или «ООО „Название“»" placeholder="ИП …" />
          <F {...p} name="inn" label="ИНН" hint="10 цифр у ООО, 12 у ИП" />
          <F {...p} name="ogrn" label="ОГРН / ОГРНИП" hint="13 цифр у ООО, 15 у ИП" />
          <F {...p} name="address" label="Адрес" hint="Юридический адрес (у ИП можно указать только город)" />
          <F {...p} name="email" label="Почта для запросов по персональным данным" hint="Сюда клиенты пишут, чтобы узнать, что о них хранится, или отозвать согласие" placeholder="info@…" />
        </div>
      </section>
      <div className="row">
        <button className="btn btn-primary" disabled={pending}>{pending ? "Сохраняем…" : "Сохранить"}</button>
        {st.message && <span role="status" className={st.ok ? "" : "err-text"}>{st.message}</span>}
      </div>
    </form>
  );
}
