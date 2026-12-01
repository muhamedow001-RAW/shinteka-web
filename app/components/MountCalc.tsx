"use client";
import { useMemo, useState } from "react";
import { colIndex, type Prices, type RowId } from "@/lib/prices";

const rub = (n: number) => n.toLocaleString("ru-RU") + " ₽";

type Kind = "car" | "lp" | "mt" | "c";
const KINDS: { id: Kind; name: string }[] = [
  { id: "car", name: "Легковой" },
  { id: "lp", name: "Низкий профиль, RunFlat, внедорожник" },
  { id: "mt", name: "Грязевые M/T" },
  { id: "c", name: "Лёгкогрузовые (кат. C)" },
];
const DIAMS = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

/** «205/55 R16», «205 55 16», «205/55r16» → профиль и диаметр */
function parse(s: string) {
  const m = /(\d{3})\s*[/\s-]\s*(\d{2})\s*(?:z?r)?\s*(\d{2})/i.exec(s);
  return m ? { profile: +m[2], diameter: +m[3] } : null;
}

/** Калькулятор шиномонтажа: размер или диаметр → тип → колёса → операции. Цены — из прайса в админке. */
export default function MountCalc({ prices }: { prices: Prices }) {
  const [size, setSize] = useState("");
  const [kind, setKind] = useState<Kind>("car");
  const [d, setD] = useState(16);
  const [qty, setQty] = useState(4);
  const [off, setOff] = useState<RowId[]>([]);

  const table = prices.mount.find((m) => m.kind === (kind === "car" || kind === "c" ? "car" : "lp")) ?? prices.mount[0];
  const col = kind === "c" ? table.cols.length - 1 : colIndex(d);
  const k = kind === "mt" ? 1 + prices.mtPct / 100 : 1;
  const r = useMemo(() => {
    const ops = table.rows.map((row) => ({ ...row, price: Math.round((row.cells[col] ?? 0) * k) }));
    const all = off.length === 0;
    const perWheel = all ? Math.round((table.total1[col] ?? 0) * k) : ops.filter((o) => !off.includes(o.id)).reduce((a, o) => a + o.price, 0);
    return { ops, perWheel, all };
  }, [table, col, k, off]);

  const onSize = (v: string) => {
    setSize(v);
    const p = parse(v);
    if (!p) return;
    setD(Math.min(23, Math.max(13, p.diameter)));
    if (p.profile <= 40 && kind === "car") setKind("lp");
    if (p.profile > 40 && kind === "lp") setKind("car");
  };

  return (
    <div className="panel mc">
      <div className="mc-in">
        <div className="field">
          <label htmlFor="mc-size">Ваш размер шин</label>
          <input id="mc-size" value={size} onChange={(e) => onSize(e.target.value)} placeholder="например, 205/55 R16" inputMode="text" autoComplete="off" />
          <span className="small muted">Написан на боковине шины. Или выберите диаметр ниже.</span>
        </div>
        <div className="mc-group" role="radiogroup" aria-label="Тип шин">
          {KINDS.map((x) => <button key={x.id} type="button" role="radio" aria-checked={kind === x.id} className={`chip${kind === x.id ? " on" : ""}`} onClick={() => setKind(x.id)}>{x.name}</button>)}
        </div>
        {kind !== "c" && (
          <div className="mc-group" role="radiogroup" aria-label="Диаметр">
            {DIAMS.map((x) => <button key={x} type="button" role="radio" aria-checked={d === x} className={`chip${d === x ? " on" : ""}`} onClick={() => setD(x)}>{x === 23 ? "R23+" : `R${x}`}</button>)}
          </div>
        )}
        <div className="mc-group" role="radiogroup" aria-label="Сколько колёс">
          <span className="small muted">Колёс:</span>
          {[1, 2, 3, 4].map((x) => <button key={x} type="button" role="radio" aria-checked={qty === x} className={`chip${qty === x ? " on" : ""}`} onClick={() => setQty(x)}>{x}</button>)}
        </div>
        <fieldset className="mount-opts">
          <legend>Что делаем с каждым колесом</legend>
          {r.ops.map((o) => (
            <label key={o.id} className="mount-opt">
              <input type="checkbox" checked={!off.includes(o.id)} onChange={(e) => setOff(e.target.checked ? off.filter((x) => x !== o.id) : [...off, o.id])} />
              <span>{o.name}<span className="num muted"> · {rub(o.price)}</span></span>
            </label>
          ))}
        </fieldset>
      </div>
      <div className="mc-out" aria-live="polite">
        <span className="small muted">{table.cols[col]}{kind === "mt" ? ` · M/T +${prices.mtPct}%` : ""}{r.all ? " · полный шиномонтаж" : ""}</span>
        <div className="mc-total num">{rub(r.perWheel * qty)}</div>
        <span className="small">{qty} × {rub(r.perWheel)} за колесо</span>
      </div>
    </div>
  );
}
