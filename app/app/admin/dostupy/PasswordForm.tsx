"use client";
import { useActionState, useEffect, useRef } from "react";
import SaveBar from "../_shell/SaveBar";
import { useToastAction } from "../_shell/toast";
import { useUnsaved } from "../_shell/unsaved";
import { changePassword, type PasswordState } from "../actions";

const F = ({ name, label, hint, err, auto }: { name: string; label: string; hint?: string; err?: string; auto: string }) => (
  <div className={`field${err ? " err" : ""}`}>
    <label htmlFor={`pw-${name}`}>{label}</label>
    <input id={`pw-${name}`} name={name} type="password" autoComplete={auto} required />
    {hint && <span className="small muted">{hint}</span>}
    {err && <span className="small err-text">{err}</span>}
  </div>
);

export default function PasswordForm() {
  const [st, action, pending] = useActionState<PasswordState, FormData>(useToastAction(changePassword), { ok: false, message: "" });
  const form = useRef<HTMLFormElement>(null);
  const { dirty, reset } = useUnsaved(form, st.n);
  useEffect(() => {
    if (st.ok) reset();
  }, [st]); // eslint-disable-line react-hooks/exhaustive-deps
  const e = st.errors ?? {};
  return (
    <form ref={form} key={st.n ?? 0} action={action} className="stack">
      <div className="adm-form">
        <div className="full"><F name="current" label="Текущий пароль" err={e.current} auto="current-password" /></div>
        <F name="next" label="Новый пароль" hint="Не короче 10 символов, не только цифры. Удобно — 3–4 случайных слова." err={e.next} auto="new-password" />
        <F name="again" label="Новый пароль ещё раз" err={e.again} auto="new-password" />
      </div>
      <SaveBar dirty={dirty} pending={pending} label="Сменить пароль" />
    </form>
  );
}
