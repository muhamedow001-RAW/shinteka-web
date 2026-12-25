"use client";
import Link from "@/components/Link";
import { useMemo, useState } from "react";
import {
  CALC_DIAMS, CALC_PROFILES, CALC_WIDTHS, RIM_ET, RIM_J, US_DIAMS, US_OD, US_W,
  alternatives, bulge, compare, defaultRim, geometry, realSpeed, rimShift, seat, similarity, sizeName, sizeParam, sizeSlug, tireShift, usSize,
  type CatalogSize, type Geometry, type Rim, type Size, type Verdict,
} from "@/lib/tirecalc";
import { Scene, type Tab } from "./Scene";
import s from "./calc.module.css";

const n1 = (x: number) => x.toLocaleString("ru-RU", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const n0 = (x: number) => Math.round(x).toLocaleString("ru-RU");
const nd = (x: number) => x.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const signed = (x: number, f = n1) => (Math.abs(x) < 0.05 ? "0" : (x > 0 ? "+" : "−") + f(Math.abs(x)));
const rub = (x: number) => x.toLocaleString("ru-RU") + " ₽";

export const VERDICT: Record<Verdict, { cls: string; title: string; text: string }> = {
  ok: { cls: s.ok, title: "Оптимально", text: "Оптимально: разница в пределах 1,5%" },
  acceptable: { cls: s.warn, title: "Допустимо", text: "Допустимо: 1,5–3%, проверьте зазоры в арках" },
  bad: { cls: s.bad, title: "Не рекомендуется", text: "Не рекомендуется: больше 3% — спидометр, ABS и ESP будут ошибаться" },
};

/** Ближайший метрический размер из списков калькулятора */
function toMetric(v: Size): Size {
  const near = (list: number[], x: number) => list.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  return { width: near(CALC_WIDTHS, v.width), profile: near(CALC_PROFILES, v.profile), diameter: near(CALC_DIAMS, v.diameter) };
}

function SizeFields({ id, label, dot, v, onChange }: { id: string; label: string; dot: string; v: Size; onChange: (v: Size) => void }) {
  const us = !!v.us;
  const toUs = () => {
    // ближайший американский размер по наружному диаметру и ширине
    const g = geometry(v);
    const od = US_OD.reduce((a, b) => (Math.abs(b * 25.4 - g.outer) < Math.abs(a * 25.4 - g.outer) ? b : a));
    const w = US_W.reduce((a, b) => (Math.abs(b * 25.4 - v.width) < Math.abs(a * 25.4 - v.width) ? b : a));
    const d = US_DIAMS.includes(v.diameter) ? v.diameter : 15;
    onChange(usSize(od, w, d));
  };
  return (
    <fieldset className={s.size}>
      <legend><span className={`${s.dot} ${dot}`} />{label}</legend>
      <div className={s.mode} role="radiogroup" aria-label={`${label}: формат размера`}>
        <button type="button" role="radio" aria-checked={!us} onClick={() => us && onChange(toMetric(v))}>Метрический</button>
        <button type="button" role="radio" aria-checked={us} onClick={() => !us && toUs()}>Американский</button>
      </div>
      {us ? (
        <div className={s.selects}>
          <div className="field"><label htmlFor={`${id}o`}>Диаметр, ″</label>
            <select id={`${id}o`} value={v.us!.od} onChange={(e) => onChange(usSize(+e.target.value, v.us!.w, v.diameter))}>{US_OD.filter((x) => x * 25.4 > v.diameter * 25.4 + 50).map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label htmlFor={`${id}u`}>Ширина, ″</label>
            <select id={`${id}u`} value={v.us!.w} onChange={(e) => onChange(usSize(v.us!.od, +e.target.value, v.diameter))}>{US_W.map((x) => <option key={x} value={x}>{nd(x)}</option>)}</select></div>
          <div className="field"><label htmlFor={`${id}d`}>Диск</label>
            <select id={`${id}d`} value={v.diameter} onChange={(e) => onChange(usSize(v.us!.od, v.us!.w, +e.target.value))}>{US_DIAMS.filter((x) => v.us!.od * 25.4 > x * 25.4 + 50).map((x) => <option key={x} value={x}>R{x}</option>)}</select></div>
        </div>
      ) : (
        <div className={s.selects}>
          <div className="field"><label htmlFor={`${id}w`}>Ширина</label>
            <select id={`${id}w`} value={v.width} onChange={(e) => onChange({ ...v, width: +e.target.value })}>{CALC_WIDTHS.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label htmlFor={`${id}p`}>Профиль</label>
            <select id={`${id}p`} value={v.profile} onChange={(e) => onChange({ ...v, profile: +e.target.value })}>{CALC_PROFILES.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label htmlFor={`${id}d`}>Диаметр</label>
            <select id={`${id}d`} value={v.diameter} onChange={(e) => onChange({ ...v, diameter: +e.target.value })}>{CALC_DIAMS.map((x) => <option key={x} value={x}>R{x}</option>)}</select></div>
        </div>
      )}
    </fieldset>
  );
}

function RimFields({ id, r, onChange }: { id: string; r: Rim; onChange: (r: Rim) => void }) {
  return (
    <div className={s.rimRow}>
      <div className="field"><label htmlFor={`${id}j`}>Ширина диска, J</label>
        <select id={`${id}j`} value={r.j} onChange={(e) => onChange({ ...r, j: +e.target.value })}>{RIM_J.map((x) => <option key={x} value={x}>{nd(x)}J</option>)}</select></div>
      <div className="field"><label htmlFor={`${id}e`}>Вылет ET</label>
        <select id={`${id}e`} value={r.et} onChange={(e) => onChange({ ...r, et: +e.target.value })}>{RIM_ET.map((x) => <option key={x} value={x}>ET{x}</option>)}</select></div>
    </div>
  );
}

/** «Что изменится» — тот же расчёт, но словами: то, что водитель заметит сам */
function Changes({ sa, sb, a, b, clearance }: { sa: Size; sb: Size; a: Geometry; b: Geometry; clearance: number }) {
  const same = (x: number) => Math.abs(x) < 0.5;
  const real60 = realSpeed(60, a, b);
  const dw = sb.width - sa.width;
  const dsw = b.sidewall - a.sidewall;
  const items = [
    same(clearance) ? "Высота машины не изменится." : `Машина станет ${clearance > 0 ? "выше" : "ниже"} на ${n1(Math.abs(clearance))} мм.`,
    Math.abs(real60 - 60) < 0.1 ? "Спидометр будет показывать как раньше." : `Когда на приборе 60 км/ч, реальная скорость — ${n1(real60)} км/ч.`,
    same(dw) ? "Ширина шины та же." : `Шина ${dw > 0 ? "шире" : "уже"} на ${n0(Math.abs(dw))} мм — пятно контакта ${dw > 0 ? "больше" : "меньше"}.`,
    same(dsw) ? "Высота боковины та же." : `Боковина ${dsw > 0 ? "выше" : "ниже"} на ${n1(Math.abs(dsw))} мм.`,
  ];
  return (
    <div className={s.changes}>
      <h2 className={s.h}>Что изменится</h2>
      <ul>{items.map((t) => <li key={t}>{t}</li>)}</ul>
    </div>
  );
}

/** Ссылка на это сравнение: размеры и диски уже в адресе страницы */
function CopyLink() {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setDone(true); setTimeout(() => setDone(false), 2500); } catch { /* буфер недоступен — адрес и так в строке браузера */ }
  };
  return <button type="button" className="btn btn-quiet btn-sm" onClick={copy}>{done ? "Ссылка скопирована" : "Скопировать ссылку на сравнение"}</button>;
}

/** Спидометр: шкала 0–220, стрелка на показаниях, рядом реальная скорость */
function Speedometer({ a, b }: { a: Geometry; b: Geometry }) {
  const [v, setV] = useState(100);
  const real = realSpeed(v, a, b);
  const ang = (x: number) => Math.PI * (1 - Math.min(x, 220) / 220); // 0 слева, 220 справа
  const pt = (x: number, r: number) => [110 + r * Math.cos(ang(x)), 110 - r * Math.sin(ang(x))];
  const [nx, ny] = pt(v, 78);
  const [rx, ry] = pt(real, 92);
  return (
    <section className={s.block}>
      <h2>Спидометр в реальности</h2>
      <div className={s.speed}>
        <svg viewBox="0 0 220 130" className={s.gauge} role="img" aria-label={`На приборе ${v} км/ч, реально ${n1(real)} км/ч`}>
          <path d="M 18 110 A 92 92 0 0 1 202 110" className={s.gaugeArc} />
          {Array.from({ length: 12 }, (_, i) => i * 20).map((x) => {
            const [x1, y1] = pt(x, 92);
            const [x2, y2] = pt(x, 82);
            const [tx, ty] = pt(x, 68);
            return <g key={x}><line x1={x1} y1={y1} x2={x2} y2={y2} className={s.tick} />{x % 40 === 0 && <text x={tx} y={ty + 3} textAnchor="middle" className={s.tickText}>{x}</text>}</g>;
          })}
          <circle cx={rx} cy={ry} r={4} className={s.realDot} />
          <line x1={110} y1={110} x2={nx} y2={ny} className={s.needle} />
          <circle cx={110} cy={110} r={6} className={s.hub} />
        </svg>
        <div className="stack">
          <label className="small muted" htmlFor="spd">На приборе: <b className={s.big}>{v} км/ч</b></label>
          <input id="spd" type="range" min={20} max={200} step={5} value={v} onChange={(e) => setV(+e.target.value)} className={s.range} />
          <div className="row" role="group" aria-label="Быстрый выбор">
            {[["Город", 60], ["Трасса", 90], ["Магистраль", 130]].map(([t, x]) => (
              <button key={t} type="button" className={`chip${v === x ? " on" : ""}`} onClick={() => setV(+x)}>{t} {x}</button>
            ))}
          </div>
          <p className={s.realLine}>Реально: <b>{n1(real)} км/ч</b> <span className="muted">({signed(real - v)} км/ч, {signed((real / v - 1) * 100)}%)</span></p>
          <p className="small muted">Без учёта заводской погрешности спидометра, давления и износа шин.</p>
        </div>
      </div>
    </section>
  );
}

export default function Calculator({ initialA, initialB, initialRims, catalog }: {
  initialA: Size; initialB: Size; initialRims: { on: boolean; a: Rim; b: Rim } | null; catalog: CatalogSize[];
}) {
  const [sa, setA] = useState(initialA);
  const [sb, setB] = useState(initialB);
  const [rimsOn, setRimsOn] = useState(initialRims?.on ?? false);
  const [ra, setRa] = useState<Rim>(initialRims?.a ?? defaultRim(initialA));
  const [rb, setRb] = useState<Rim>(initialRims?.b ?? defaultRim(initialB));
  const [tab, setTab] = useState<Tab>("compare");
  const [altD, setAltD] = useState<number | null>(null);

  const sync = (na: Size, nb: Size, on: boolean, a: Rim, b: Rim) => {
    // ссылкой можно поделиться; такие URL закрыты от индексации (canonical — на чистую страницу)
    const q = `?a=${sizeParam(na)}&b=${sizeParam(nb)}` + (on ? `&rim=1&ra=${a.j}-${a.et}&rb=${b.j}-${b.et}` : "");
    window.history.replaceState(null, "", q);
  };
  const setSizes = (na: Size, nb: Size) => {
    // диск по умолчанию следует за размером, пока диски не включены
    const a2 = rimsOn ? ra : defaultRim(na);
    const b2 = rimsOn ? rb : defaultRim(nb);
    setA(na); setB(nb); setRa(a2); setRb(b2);
    sync(na, nb, rimsOn, a2, b2);
  };
  const setRims = (on: boolean, a: Rim, b: Rim) => {
    setRimsOn(on); setRa(a); setRb(b);
    if (!on && tab === "seat") setTab("compare");
    sync(sa, sb, on, a, b);
  };

  const c = compare(sa, sb);
  const v = VERDICT[c.verdict];
  const score = similarity(sa, sb);
  const ts = tireShift(sa, sb, rimsOn ? ra : undefined, rimsOn ? rb : undefined);
  const rs = rimShift(ra, rb);
  const alts = useMemo(() => alternatives(sa, catalog), [sa, catalog]);
  const altDiams = [...new Set(alts.map((x) => x.diameter))].sort((x, y) => x - y);
  const altShown = alts.filter((x) => altD === null || x.diameter === altD);
  const pickAlt = (x: CatalogSize) => {
    setSizes(sa, { width: x.width, profile: x.profile, diameter: x.diameter });
    document.getElementById("calc-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const rows: [string, number, number, (x: number) => string][] = [
    ["Ширина шины, мм", sa.width, sb.width, n0],
    ["Высота профиля, мм", c.a.sidewall, c.b.sidewall, n1],
    ["Диаметр диска, мм", c.a.rim, c.b.rim, n1],
    ["Наружный диаметр, мм", c.a.outer, c.b.outer, n1],
    ["Длина окружности, мм", c.a.circumference, c.b.circumference, n1],
    ["Оборотов на 1 км", c.a.revsPerKm, c.b.revsPerKm, n1],
    ...(rimsOn ? ([["Ширина диска, мм", ra.j * 25.4, rb.j * 25.4, n1], ["Вылет ET, мм", ra.et, rb.et, n0]] as [string, number, number, (x: number) => string][]) : []),
  ];
  const scaleX = Math.min(Math.abs(c.diffPct), 5) / 5 * 100;

  return (
    <div className={s.calc} id="calc-top">
      <div className={s.top}>
        <div className={s.config}>
          <h2 className={s.h}>Конфигурация</h2>
          <SizeFields id="a" label="Штатное колесо" dot={s.dotA} v={sa} onChange={(x) => setSizes(x, sb)} />
          {rimsOn && <RimFields id="ra" r={ra} onChange={(x) => setRims(true, x, rb)} />}
          <SizeFields id="b" label="Новое колесо" dot={s.dotB} v={sb} onChange={(x) => setSizes(sa, x)} />
          {rimsOn && <RimFields id="rb" r={rb} onChange={(x) => setRims(true, ra, x)} />}
          <label className={`row small ${s.check}`}><input type="checkbox" checked={rimsOn} onChange={(e) => setRims(e.target.checked, ra, rb)} /> Учитывать диски (ширина J и вылет ET)</label>
          {!rimsOn && <p className="small muted">Диски по умолчанию: {nd(ra.j)}J ET{ra.et} и {nd(rb.j)}J ET{rb.et} — середина рекомендуемой ширины.</p>}
        </div>

        <Scene tab={tab} setTab={setTab} sa={sa} sb={sb} c={c} rimsOn={rimsOn} ra={ra} rb={rb} />
      </div>

      <p className={`${s.verdict} ${v.cls}`} aria-live="polite">
        <b>{sizeName(sb)}: {signed(c.diffPct)}% по диаметру.</b> {v.text}.
      </p>

      <Changes sa={sa} sb={sb} a={c.a} b={c.b} clearance={c.clearance} />

      <Speedometer a={c.a} b={c.b} />

      <section className={s.block}>
        <h2>Отчёт по совместимости</h2>
        <div className={s.report}>
          <div className={`${s.card} ${v.cls}`}>
            <div className={s.score}><b>{score}</b><span>/100</span></div>
            <p className="small muted">сходство геометрии</p>
            <p><b>{v.title}.</b> {sizeName(sb)} вместо {sizeName(sa)}: {signed(c.diffPct)}% по наружному диаметру.</p>
            <div className={s.scale} aria-hidden="true">
              <span className={s.zOk} /><span className={s.zWarn} /><span className={s.zBad} />
              <i style={{ left: `${scaleX}%` }} />
            </div>
            <div className={`small muted ${s.scaleLbl}`}><span>0%</span><span>1,5%</span><span className={s.lblLast}><span>3%</span><span>5%+</span></span></div>
          </div>
          <div className={s.card}>
            <h3>Положение шины</h3>
            <p>Боковина {ts.outward >= 0 ? "ближе к крылу" : "дальше от крыла"} на <b>{n1(Math.abs(ts.outward))} мм</b>, {ts.inward >= 0 ? "ближе к подвеске" : "дальше от подвески"} на <b>{n1(Math.abs(ts.inward))} мм</b>.</p>
            {rimsOn ? (
              <p className="small">Край диска: наружу {signed(rs.outward)} мм, внутрь {signed(rs.inward)} мм. Выступ шины над полкой: {n1(bulge(sa, ra))} → {n1(bulge(sb, rb))} мм на сторону.{seat(sb, rb) !== "ok" && <> <b>{seat(sb, rb) === "narrow" ? "Диск узковат" : "Диск широковат"} для {sizeName(sb)}.</b></>}</p>
            ) : <p className="small muted">Включите «Учитывать диски», чтобы посчитать сдвиг с учётом ширины диска и ET.</p>}
            <p className="small">Клиренс: <b>{signed(c.clearance)} мм</b>.</p>
          </div>
          <div className={s.card}>
            <h3>Геометрия колеса</h3>
            <ul className={s.wasNow}>
              <li>Высота боковины <s>{n1(c.a.sidewall)}</s> <b>{n1(c.b.sidewall)} мм</b></li>
              <li>Окружность <s>{n0(c.a.circumference)}</s> <b>{n0(c.b.circumference)} мм</b></li>
              <li>Оборотов на км <s>{n1(c.a.revsPerKm)}</s> <b>{n1(c.b.revsPerKm)}</b></li>
            </ul>
          </div>
        </div>
        <div className={s.tableWrap}>
          <table className="t num">
            <thead><tr><th></th><th>{sizeName(sa)}</th><th>{sizeName(sb)}</th><th>Разница</th></tr></thead>
            <tbody>
              {rows.map(([name, x, y, f]) => <tr key={name}><td>{name}</td><td>{f(x)}</td><td>{f(y)}</td><td>{signed(y - x, f)}</td></tr>)}
              <tr><td>Клиренс</td><td colSpan={2}></td><td>{signed(c.clearance)} мм</td></tr>
              <tr><td>Рекомендуемая ширина диска, дюймы</td><td>{c.a.rimWidth.map(nd).join("–")}</td><td>{c.b.rimWidth.map(nd).join("–")}</td><td></td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className={s.block}>
        <h2>Альтернативные размеры в каталоге</h2>
        <p className="small muted">Размеры, которые есть у нас в наличии, в пределах ±3% от наружного диаметра {sizeName(sa)}. Нажмите — подставим в сравнение.</p>
        {altDiams.length > 1 && (
          <div className="row" role="group" aria-label="Посадочный диаметр" style={{ flexWrap: "wrap", margin: "8px 0" }}>
            <button type="button" className={`chip${altD === null ? " on" : ""}`} onClick={() => setAltD(null)}>Все</button>
            {altDiams.map((d) => <button key={d} type="button" className={`chip${altD === d ? " on" : ""}`} onClick={() => setAltD(d)}>R{d}</button>)}
          </div>
        )}
        {altShown.length ? (
          <div className={s.tableWrap}>
            <table className={`t num ${s.alts}`}>
              <thead><tr><th>Размер</th><th>Наружный Ø</th><th>Отклонение</th><th>В каталоге</th></tr></thead>
              <tbody>{altShown.slice(0, 24).map((x) => {
                const vd = Math.abs(x.diffPct) <= 1.5 ? s.ok : s.warn;
                return (
                  <tr key={`${x.width}-${x.profile}-${x.diameter}`}>
                    <td><button type="button" className={s.altBtn} onClick={() => pickAlt(x)}>{x.width}/{x.profile} R{x.diameter}</button></td>
                    <td>{n1(x.outer)} мм</td>
                    <td><span className={`${s.badge} ${vd}`}>{signed(x.diffPct)}%</span></td>
                    <td><Link href={`/shiny/${x.width}-${x.profile}-r${x.diameter}/`}>{x.models} {x.models === 1 ? "модель" : x.models < 5 ? "модели" : "моделей"} · от {rub(x.min)}</Link></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        ) : <p className="muted">В каталоге нет размеров в пределах 3% от {sizeName(sa)}.</p>}
        {alts.length > 24 && <p className="small muted">Показаны 24 ближайших из {alts.length}.</p>}
      </section>

      <div className={s.important}>
        <b>Важно.</b> Калькулятор считает геометрию по номинальным размерам. Он не учитывает арки, тормоза и подвеску конкретной машины — сверьтесь с допусками производителя автомобиля.
      </div>

      <div className="row" style={{ marginTop: 24 }}>
        {sb.us
          ? <Link className="btn btn-primary" href="/shiny/">Каталог шин</Link>
          : <Link className="btn btn-primary" href={`/shiny/${sizeSlug(sb)}/`}>Показать шины {sizeName(sb)}</Link>}
        <Link className="btn btn-quiet" href="/shinomontazh/ceny/">Цены на шиномонтаж</Link>
        <CopyLink />
      </div>
    </div>
  );
}
