"use client";
import { useLayoutEffect, useRef } from "react";
import { sameValue } from "@/lib/texts/edit";
import type { Field, Row, Value } from "@/lib/texts/types";

interface InputProps { id: string; name: string; value: string; onChange: (v: string) => void; max: number; multi?: boolean; rich?: boolean; hint?: string; error?: string; seo?: [number, number]; hideName?: boolean; tel?: boolean }

/** Поле с кнопками «Ж» и «Ссылка», счётчиком и ошибкой; высота растёт вместе с текстом */
export function TextInput({ id, name, value, onChange, max, multi, rich, hint, error, seo, hideName, tel }: InputProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);

  const wrap = (kind: "b" | "a") => {
    const el = ref.current;
    if (!el) return;
    const [a, b] = [el.selectionStart, el.selectionEnd];
    const sel = value.slice(a, b);
    if (!sel.trim()) { alert("Сначала выделите слова в поле"); return; }
    let next = `**${sel}**`;
    if (kind === "a") {
      const href = prompt("Куда ведёт ссылка? Страница сайта, например /dostavka/, или адрес с https://", "/")?.trim();
      if (!href) return;
      next = `[${sel}](${href})`;
    }
    onChange(value.slice(0, a) + next + value.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a, a + next.length); });
  };
  const len = value.length;
  const note = [hint, seo && (len < seo[0] ? `${len} знаков, лучше от ${seo[0]}` : len > seo[1] ? `${len} знаков, лучше до ${seo[1]}: длинное поиск обрежет` : `${len} знаков, хорошая длина`), !seo && len > max * 0.9 && `${len} из ${max} знаков`].filter(Boolean).join(". ");
  return (
    <div className={`tx-f${error ? " err" : ""}`}>
      <div className="tx-f-head">
        <label htmlFor={id} className={hideName ? "sr-only" : undefined}>{name}</label>
        {rich && <span className="tx-tools"><button type="button" onClick={() => wrap("b")} aria-label={`Жирный: ${name}`} title="Жирный"><b>Ж</b></button><button type="button" onClick={() => wrap("a")} aria-label={`Ссылка: ${name}`}>Ссылка</button></span>}
      </div>
      <textarea id={id} ref={ref} rows={multi ? 3 : 1} value={value} inputMode={tel ? "tel" : undefined} aria-invalid={Boolean(error)} aria-describedby={note || error ? `${id}-n` : undefined}
        onChange={(e) => onChange(multi ? e.target.value : e.target.value.replace(/\n/g, " "))} />
      {(note || error) && <p id={`${id}-n`} className="small">{error && <span className="tx-err" role="alert">{error} </span>}{note && <span className="muted">{note}</span>}</p>}
    </div>
  );
}

/** Список или строки: добавить, убрать, переставить */
function Items<T>({ list, set, blank, min, max, render }: { list: T[]; set: (l: T[]) => void; blank: T; min: number; max: number; render: (x: T, i: number, on: (v: T) => void) => React.ReactNode }) {
  const swap = (i: number, j: number) => { const l = [...list]; [l[i], l[j]] = [l[j], l[i]]; set(l); };
  return (
    <>
      <ol className="tx-items">
        {list.map((x, i) => (
          <li key={i}>
            <div className="tx-item">{render(x, i, (v) => set(list.map((y, j) => (j === i ? v : y))))}</div>
            <span className="tx-item-btns">
              <button type="button" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label={`Поднять строку ${i + 1}`}>↑</button>
              <button type="button" disabled={i === list.length - 1} onClick={() => swap(i, i + 1)} aria-label={`Опустить строку ${i + 1}`}>↓</button>
              <button type="button" disabled={list.length <= min} onClick={() => set(list.filter((_, j) => j !== i))} aria-label={`Убрать строку ${i + 1}`}>×</button>
            </span>
          </li>
        ))}
      </ol>
      {list.length < max && <button type="button" className="btn btn-quiet btn-sm" onClick={() => set([...list, blank])}>+ Добавить строку</button>}
    </>
  );
}

export function FieldEditor({ id, f, v, error, onChange, rich, maxItems }: { id: string; f: Field; v: Value; error?: string; onChange: (v: Value) => void; rich: boolean; maxItems: number }) {
  const canRich = rich && !f.plain && !f.href && !f.phone;
  const back = !sameValue(v, f.def) && <button type="button" className="tx-back" onClick={() => onChange(f.def)}>Вернуть исходный текст<span className="sr-only">: {f.name}</span></button>;
  if (typeof v === "string") return <div><TextInput id={id} name={f.name} value={v} onChange={onChange} max={f.max} multi={f.kind === "text"} rich={canRich} hint={!v.trim() && !f.emptyOk ? "Пусто: после сохранения останется прежний текст" : f.hint} error={error} seo={f.seo} tel={f.phone} />{back}</div>;
  const min = f.emptyOk ? 0 : 1;
  return (
    <div id={id} role="group" aria-label={f.name}>
      <p className="tx-name">{f.name}</p>
      {f.hint && <p className="small muted">{f.hint}</p>}
      {error && <p className="tx-err small" role="alert">{error}</p>}
      {f.kind === "list"
        ? <Items<string> list={v as string[]} set={onChange} blank="" min={min} max={maxItems} render={(x, i, on) => <TextInput id={`${id}-${i}`} name={`Пункт ${i + 1}`} hideName value={x} onChange={on} max={f.max} rich={canRich} />} />
        : <Items<Row> list={v as Row[]} set={onChange} blank={Object.fromEntries((f.cols ?? []).map((c) => [c.k, ""]))} min={min} max={(f.cols ?? []).some((c) => c.fixed) ? 0 : maxItems}
            render={(x, i, on) => (f.cols ?? []).map((c) => c.fixed ? <b key={c.k}>{x[c.k]}</b> : <TextInput key={c.k} id={`${id}-${i}-${c.k}`} name={c.name} value={x[c.k] ?? ""} onChange={(s) => on({ ...x, [c.k]: s })} max={c.max} multi={c.multi} rich={canRich && !c.href} />)} />}
      <div>{back}</div>
    </div>
  );
}
