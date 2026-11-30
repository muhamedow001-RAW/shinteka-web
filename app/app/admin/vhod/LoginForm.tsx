"use client";
import { useActionState } from "react";
import { login, type AdminState } from "../actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState<AdminState, FormData>(login, { ok: false, message: "" });
  return (
    <form action={action} className="stack">
      <div className="field"><label htmlFor="pw">Пароль</label><input id="pw" name="password" type="password" autoComplete="current-password" required /></div>
      {state.message && <p role="alert" style={{ color: "var(--c-error)" }}>{state.message}</p>}
      <button className="btn btn-secondary" disabled={pending}>{pending ? "Проверяем…" : "Войти"}</button>
    </form>
  );
}
