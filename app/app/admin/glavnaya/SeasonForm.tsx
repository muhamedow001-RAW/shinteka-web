"use client";
import { useActionState } from "react";
import { SEASON_MODES, type SeasonMode } from "@/lib/season";
import { saveSeason } from "./actions";

export default function SeasonForm({ mode }: { mode: SeasonMode }) {
  const [st, action, pending] = useActionState(saveSeason, { ok: true, message: "" });
  return (
    <form action={action} className="panel stack" style={{ marginBottom: 16 }}>
      <h2 style={{ margin: 0 }}>Сезон на главной</h2>
      <p className="small muted" style={{ margin: 0 }}>От сезона зависят заголовок первого экрана, «Шины в наличии», популярные размеры и совет мастера — если их тексты ниже пустые. Ссылка из рекламы может задать сезон сама: <code>?season=letnie</code> или слово «летние»/«зимние» в utm_term.</p>
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        {Object.entries(SEASON_MODES).map(([k, label]) => (
          <label key={k} className="row small" style={{ gap: 6 }}><input type="radio" name="mode" value={k} defaultChecked={mode === k} /> {label}</label>
        ))}
      </div>
      <div className="row">
        <button className="btn btn-primary btn-sm" disabled={pending}>{pending ? "Сохраняем…" : "Сохранить сезон"}</button>
        {st.message && <span role="status" className={st.ok ? "" : "err-text"}>{st.message}</span>}
      </div>
    </form>
  );
}
