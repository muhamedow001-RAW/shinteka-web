"use client";
import Link from "next/link";
import { useState } from "react";
import { CALC_DIAMS, CALC_PROFILES, CALC_WIDTHS, compare, sizeName, sizeParam, type Size, type Verdict } from "@/lib/tirecalc";
import s from "./calc.module.css";

const n1 = (x: number) => x.toLocaleString("ru-RU", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const n0 = (x: number) => Math.round(x).toLocaleString("ru-RU");
const n0d = (x: number) => x.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const signed = (x: number, f = n1) => (x > 0 ? "+" : x < 0 ? "−" : "") + f(Math.abs(x));

const VERDICT: Record<Verdict, { cls: string; text: string }> = {
  ok: { cls: s.ok, text: "Оптимально: разница в пределах 1,5%" },
  acceptable: { cls: s.warn, text: "Допустимо: 1,5–3%, проверьте зазоры в арках" },
  bad: { cls: s.bad, text: "Не рекомендуется: больше 3%" },
};

function SizeFields({ id, label, v, onChange }: { id: string; label: string; v: Size; onChange: (v: Size) => void }) {
  return (
    <fieldset className={s.size}>
      <legend>{label}</legend>
      <div className="field"><label htmlFor={`${id}w`}>Ширина</label>
        <select id={`${id}w`} value={v.width} onChange={(e) => onChange({ ...v, width: +e.target.value })}>{CALC_WIDTHS.map((x) => <option key={x}>{x}</option>)}</select></div>
      <div className="field"><label htmlFor={`${id}p`}>Профиль</label>
        <select id={`${id}p`} value={v.profile} onChange={(e) => onChange({ ...v, profile: +e.target.value })}>{CALC_PROFILES.map((x) => <option key={x}>{x}</option>)}</select></div>
      <div className="field"><label htmlFor={`${id}d`}>Диаметр</label>
        <select id={`${id}d`} value={v.diameter} onChange={(e) => onChange({ ...v, diameter: +e.target.value })}>{CALC_DIAMS.map((x) => <option key={x} value={x}>R{x}</option>)}</select></div>
    </fieldset>
  );
}

/** Схема: колёса в профиль на одной линии земли (видно и диаметр, и клиренс) + вид спереди для ширины */
function Scheme({ a, b, sa, sb }: { a: ReturnType<typeof compare>["a"]; b: ReturnType<typeof compare>["b"]; sa: Size; sb: Size }) {
  const ground = 270;
  const k = 230 / Math.max(a.outer, b.outer);
  const wheel = (g: typeof a, cls: string, dash?: boolean) => {
    const R = (g.outer / 2) * k;
    const cy = ground - R;
    return (
      <g className={cls}>
        <circle cx={140} cy={cy} r={R} className={s.tire} />
        <circle cx={140} cy={cy} r={(g.rim / 2) * k} className={s.rim} strokeDasharray={dash ? "6 5" : undefined} />
      </g>
    );
  };
  const front = (sz: Size, g: typeof a, cls: string, x: number) => {
    const w = sz.width * k;
    const h = g.outer * k;
    return <rect className={`${cls} ${s.tire}`} x={x - w / 2} y={ground - h} width={w} height={h} rx={10} />;
  };
  return (
    <svg className={s.scheme} viewBox="0 0 420 300" role="img" aria-label={`Сравнение колёс ${sizeName(sa)} и ${sizeName(sb)}`}>
      <line x1={10} x2={410} y1={ground} y2={ground} className={s.ground} />
      {wheel(a, s.was, true)}
      {wheel(b, s.now)}
      {front(sa, a, s.was, 330)}
      {front(sb, b, s.now, 330)}
      <text x={140} y={292} textAnchor="middle" className={s.cap}>сбоку</text>
      <text x={330} y={292} textAnchor="middle" className={s.cap}>спереди</text>
    </svg>
  );
}

export default function Calculator({ initialA, initialB }: { initialA: Size; initialB: Size }) {
  const [sa, setA] = useState(initialA);
  const [sb, setB] = useState(initialB);
  const c = compare(sa, sb);
  const update = (na: Size, nb: Size) => {
    setA(na);
    setB(nb);
    // ссылкой можно поделиться; такие URL закрыты от индексации (canonical — на чистую страницу)
    window.history.replaceState(null, "", `?a=${sizeParam(na)}&b=${sizeParam(nb)}`);
  };
  const v = VERDICT[c.verdict];
  const rows: [string, number, number, (x: number) => string][] = [
    ["Ширина шины, мм", sa.width, sb.width, n0],
    ["Высота профиля, мм", c.a.sidewall, c.b.sidewall, n1],
    ["Диаметр диска, мм", c.a.rim, c.b.rim, n1],
    ["Наружный диаметр, мм", c.a.outer, c.b.outer, n1],
    ["Длина окружности, мм", c.a.circumference, c.b.circumference, n1],
    ["Оборотов на 1 км", c.a.revsPerKm, c.b.revsPerKm, n1],
  ];
  return (
    <div className={s.calc}>
      <div className={s.inputs}>
        <SizeFields id="a" label="Сейчас" v={sa} onChange={(x) => update(x, sb)} />
        <SizeFields id="b" label="Новый размер" v={sb} onChange={(x) => update(sa, x)} />
      </div>

      <p className={`${s.verdict} ${v.cls}`} aria-live="polite">
        <b>{sizeName(sb)}: {signed(c.diffPct)}% по диаметру.</b> {v.text}.
      </p>

      <div className={s.result}>
        <div>
          <Scheme a={c.a} b={c.b} sa={sa} sb={sb} />
          <div className={`row small ${s.legend}`}><span className={s.lgWas}>{sizeName(sa)} — сейчас</span><span className={s.lgNow}>{sizeName(sb)} — новый</span></div>
        </div>
        <div className="stack">
          <table className="t num">
            <thead><tr><th></th><th>{sizeName(sa)}</th><th>{sizeName(sb)}</th><th>Разница</th></tr></thead>
            <tbody>
              {rows.map(([name, x, y, f]) => <tr key={name}><td>{name}</td><td>{f(x)}</td><td>{f(y)}</td><td>{signed(y - x, f)}</td></tr>)}
              <tr><td>Клиренс</td><td colSpan={2}></td><td>{signed(c.clearance)} мм</td></tr>
              <tr><td>Ширина диска, дюймы</td><td>{c.a.rimWidth.map(n0d).join("–")}</td><td>{c.b.rimWidth.map(n0d).join("–")}</td><td></td></tr>
            </tbody>
          </table>
          <table className="t num">
            <thead><tr><th>Спидометр показывает</th><th>Реальная скорость</th></tr></thead>
            <tbody>{c.speeds.map((x) => <tr key={x.shown}><td>{x.shown} км/ч</td><td>{n1(x.real)} км/ч</td></tr>)}</tbody>
          </table>
        </div>
      </div>

      <div className="row" style={{ marginTop: 24 }}>
        <Link className="btn btn-primary" href={`/shiny/${sb.width}-${sb.profile}-r${sb.diameter}/`}>Показать шины {sizeName(sb)}</Link>
        <Link className="btn btn-quiet" href="/shinomontazh/ceny/">Цены на шиномонтаж</Link>
      </div>
    </div>
  );
}
