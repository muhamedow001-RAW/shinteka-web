"use client";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import type { Prices } from "@/lib/prices";
import SaveBar from "../_shell/SaveBar";
import { useToastAction } from "../_shell/toast";
import { useUnsaved } from "../_shell/unsaved";
import { savePriceList, type PriceState } from "./actions";

const N = ({ name, v, label }: { name: string; v: number; label: string }) => <input name={name} defaultValue={v} inputMode="numeric" className="adm-num" aria-label={label} />;

const toNum = (s: string) => {
  const n = Number(s.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n) : NaN;
};
const rub = (n: number) => n.toLocaleString("ru-RU");

type Grid = string[][][]; // [таблица][строка][колонка]; последняя строка — «Итого за колесо»

/**
 * Прайс монтажа. «Итого за колесо» — цена на сайте; по решению владельца (01.12) она берётся из прайса как есть,
 * поэтому сумма операций только подсказка: считается на лету, несовпадение подсвечивается в ячейке,
 * «= сумма» подставляет её в итог по клику — сама цена никогда не меняется без человека.
 */
export default function PriceForm({ p }: { p: Prices }) {
  const [st, act, pending] = useActionState<PriceState, FormData>(useToastAction(savePriceList), { ok: false, message: "" });
  const form = useRef<HTMLFormElement>(null);
  const { dirty, reset, markDirty } = useUnsaved(form);
  useEffect(() => {
    if (st.ok) reset();
  }, [st]); // eslint-disable-line react-hooks/exhaustive-deps

  const [grid, setGrid] = useState<Grid>(() => p.mount.map((t) => [...t.rows.map((r) => r.cells.map(String)), t.total1.map(String)]));
  const set = (ti: number, ri: number, ci: number, v: string) =>
    setGrid((g) => g.map((t, a) => (a !== ti ? t : t.map((r, b) => (b !== ri ? r : r.map((c, d) => (d === ci ? v : c)))))));

  // сумма операций по колонке и расхождение с итогом
  const sums = useMemo(
    () =>
      grid.map((t) => {
        const ops = t.slice(0, -1);
        const total = t[t.length - 1];
        return total.map((tot, ci) => {
          const vals = ops.map((r) => toNum(r[ci] ?? "0"));
          const sum = vals.some(Number.isNaN) ? NaN : vals.reduce((a, b) => a + b, 0);
          return { sum, total: toNum(tot), mismatch: !Number.isNaN(sum) && toNum(tot) !== sum };
        });
      }),
    [grid],
  );
  const misCount = sums.flat().filter((s) => s.mismatch).length;

  const fix = (ti: number, ci: number) => {
    const t = grid[ti];
    set(ti, t.length - 1, ci, String(sums[ti][ci].sum));
    markDirty();
  };

  return (
    <form ref={form} action={act} className="stack">
      <p className={`adm-note${misCount ? " warn" : ""}`} role="status">
        {misCount
          ? `Итог не равен сумме операций в ${misCount} ${misCount === 1 ? "колонке" : "колонках"} — подсвечено в таблице. На сайте берётся «Итого»: если верен прайс, оставьте как есть; если ошибка — поправьте операции или нажмите «= сумма».`
          : "Итог в каждой колонке равен сумме операций."}
      </p>
      {p.mount.map((t, ti) => (
        <section key={t.kind} className="panel">
          <h2>{t.title}</h2>
          <p className="small muted">Цена за 1 колесо, ₽. «Итого за колесо» — цена полного шиномонтажа на сайте и в корзине.</p>
          <div className="table-scroll">
            <table className="t adm-price">
              <thead>
                <tr><th>Операция</th>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {t.rows.map((r, ri) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    {r.cells.map((_, ci) => {
                      const v = grid[ti][ri][ci];
                      return (
                        <td key={ci}>
                          <input name={`m${ti}_r${ri}_c${ci}`} value={v} onChange={(e) => set(ti, ri, ci, e.target.value)} inputMode="numeric" className={`adm-num${Number.isNaN(toNum(v)) ? " bad" : ""}`} aria-label={`${r.name}, ${t.cols[ci]}`} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr className="adm-sum-row">
                  <td className="small muted">Сумма операций</td>
                  {sums[ti].map((s, ci) => <td key={ci} className="small muted num">{Number.isNaN(s.sum) ? "—" : rub(s.sum)}</td>)}
                </tr>
                <tr className="adm-total-row">
                  <td><b>Итого за колесо</b></td>
                  {t.total1.map((_, ci) => {
                    const s = sums[ti][ci];
                    const v = grid[ti][t.rows.length][ci];
                    return (
                      <td key={ci} className={s.mismatch ? "adm-mis" : undefined}>
                        <input name={`m${ti}_t_c${ci}`} value={v} onChange={(e) => set(ti, t.rows.length, ci, e.target.value)} inputMode="numeric" className={`adm-num${Number.isNaN(toNum(v)) ? " bad" : ""}`} aria-label={`Итого за колесо, ${t.cols[ci]}`} aria-invalid={s.mismatch || undefined} aria-describedby={s.mismatch ? `mis-${ti}-${ci}` : undefined} />
                        {s.mismatch && (
                          <span id={`mis-${ti}-${ci}`} className="adm-mis-note">
                            {s.total > s.sum ? "+" : "−"}
                            {rub(Math.abs(s.total - s.sum))}
                            <button type="button" className="adm-fix" onClick={() => fix(ti, ci)} aria-label={`Подставить сумму операций ${rub(s.sum)} ₽ в итог: ${t.title}, ${t.cols[ci]}`}>
                              = сумма
                            </button>
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <section className="panel adm-form">
        <label className="field">Надбавка M/T (грязевые), %<N name="mtPct" v={p.mtPct} label="Надбавка M/T, %" /></label>
        <label className="field">Правка стальных дисков, от ₽<N name="rimSteel" v={p.rimsSteelFrom} label="Правка стальных дисков, от ₽" /></label>
        <div className="field full"><span>Правка литых дисков, от ₽</span>
          <div className="row">{p.rimsCast.cols.map((c, i) => <label key={c} className="small">{c}<N name={`rim_${i}`} v={p.rimsCast.from[i]} label={`Правка литых дисков ${c}, от ₽`} /></label>)}</div>
        </div>
        <div className="field full"><span>Хранение шин, ₽ ({p.storage.note})</span>
          <div className="row">{p.storage.cols.map((c, i) => (
            <span key={c} className="row small">{c}: без дисков <N name={`st_no_${i}`} v={p.storage.noRims[i]} label={`Хранение ${c} без дисков`} /> с дисками <N name={`st_with_${i}`} v={p.storage.withRims[i]} label={`Хранение ${c} с дисками`} /></span>
          ))}</div>
        </div>
        <label className="field full">Дополнительные работы — по строке: «название | цена»
          <textarea name="extras" rows={14} defaultValue={p.extras.map((x) => `${x.name} | ${x.price}`).join("\n")} />
        </label>
        <label className="field full">Примечание под прайсом<input name="footnote" defaultValue={p.footnote} maxLength={300} /></label>
      </section>
      <SaveBar dirty={dirty} pending={pending} label="Сохранить прайс" />
    </form>
  );
}
