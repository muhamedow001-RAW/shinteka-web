"use client";
import SaveBar from "../_shell/SaveBar";
import { useToastAction } from "../_shell/toast";
import { useUnsaved } from "../_shell/unsaved";
import { useActionState, useEffect, useRef } from "react";
import { SEASON_MODES, type SeasonMode } from "@/lib/season";
import { saveSeason } from "./actions";

export default function SeasonForm({ mode }: { mode: SeasonMode }) {
  const [st, action, pending] = useActionState(useToastAction(saveSeason), { ok: true, message: "" });
  const form = useRef<HTMLFormElement>(null);
  const { dirty, reset } = useUnsaved(form);
  useEffect(() => {
    if (st.ok && st.message) reset();
  }, [st]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form ref={form} action={action} className="panel stack" style={{ marginBottom: 16 }}>
      <h2 style={{ margin: 0 }}>Сезон на главной</h2>
      <p className="small muted" style={{ margin: 0 }}>От сезона зависят заголовок первого экрана, «Шины в наличии», популярные размеры и совет мастера — если их тексты ниже пустые. Ссылка из рекламы может задать сезон сама: <code>?season=letnie</code> или слово «летние»/«зимние» в utm_term.</p>
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        {Object.entries(SEASON_MODES).map(([k, label]) => (
          <label key={k} className="row small" style={{ gap: 6 }}><input type="radio" name="mode" value={k} defaultChecked={mode === k} /> {label}</label>
        ))}
      </div>
      <SaveBar dirty={dirty} pending={pending} label="Сохранить сезон" />
    </form>
  );
}
