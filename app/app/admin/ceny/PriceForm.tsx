"use client";
import { useActionState } from "react";
import type { Prices } from "@/lib/prices";
import { savePriceList, type PriceState } from "./actions";

const N = ({ name, v }: { name: string; v: number }) => <input name={name} defaultValue={v} inputMode="numeric" className="adm-num" aria-label={name} />;

export default function PriceForm({ p }: { p: Prices }) {
  const [st, act, pending] = useActionState<PriceState, FormData>(savePriceList, { ok: false, message: "" });
  return (
    <form action={act} className="stack">
      {p.mount.map((t, ti) => (
        <section key={t.kind} className="panel">
          <h2>{t.title}</h2>
          <p className="small muted">Цена за 1 колесо, ₽. «Итого за колесо» — цена полного шиномонтажа на сайте и в корзине.</p>
          <div className="table-scroll">
            <table className="t">
              <thead><tr><th>Операция</th>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>
                {t.rows.map((r, ri) => <tr key={r.id}><td>{r.name}</td>{r.cells.map((v, ci) => <td key={ci}><N name={`m${ti}_r${ri}_c${ci}`} v={v} /></td>)}</tr>)}
                <tr><td><b>Итого за колесо</b></td>{t.total1.map((v, ci) => <td key={ci}><N name={`m${ti}_t_c${ci}`} v={v} /></td>)}</tr>
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <section className="panel adm-form">
        <label className="field">Надбавка M/T (грязевые), %<N name="mtPct" v={p.mtPct} /></label>
        <label className="field">Правка стальных дисков, от ₽<N name="rimSteel" v={p.rimsSteelFrom} /></label>
        <div className="field full"><span>Правка литых дисков, от ₽</span>
          <div className="row">{p.rimsCast.cols.map((c, i) => <label key={c} className="small">{c}<N name={`rim_${i}`} v={p.rimsCast.from[i]} /></label>)}</div>
        </div>
        <div className="field full"><span>Хранение шин, ₽ ({p.storage.note})</span>
          <div className="row">{p.storage.cols.map((c, i) => (
            <span key={c} className="row small">{c}: без дисков <N name={`st_no_${i}`} v={p.storage.noRims[i]} /> с дисками <N name={`st_with_${i}`} v={p.storage.withRims[i]} /></span>
          ))}</div>
        </div>
        <label className="field full">Дополнительные работы — по строке: «название | цена»
          <textarea name="extras" rows={14} defaultValue={p.extras.map((x) => `${x.name} | ${x.price}`).join("\n")} />
        </label>
        <label className="field full">Примечание под прайсом<input name="footnote" defaultValue={p.footnote} maxLength={300} /></label>
      </section>
      <div className="row">
        <button className="btn btn-primary" disabled={pending}>{pending ? "Сохраняем…" : "Сохранить прайс"}</button>
        {st.message && <span role="status" className={st.ok ? "" : "err-text"}>{st.message}</span>}
      </div>
    </form>
  );
}
