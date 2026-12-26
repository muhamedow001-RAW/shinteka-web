"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/Link";
import TirePhoto from "@/components/TirePhoto";
import {
  CALC_DIAMS, CALC_PROFILES, CALC_WIDTHS, RIM_ET, RIM_J, US_DIAMS, US_OD, US_W,
  alternatives, compare, defaultRim, geometry, realSpeed, rimShift, seat, similarity, sizeName, sizeParam, sizeSlug, tireShift, usSize,
  type CatalogSize, type Comparison, type Rim, type Size, type Verdict,
} from "@/lib/tirecalc";
import { Scene, useMobile, type Tab } from "./Scene";
import s from "./calc.module.css";

/** Шина из наличия для блока «Шины нового размера»: самая недорогая позиция модели */
export interface Offer { slug: string; name: string; kind: string; price: number; photo?: string }
export interface CalcSize extends CatalogSize { offers: Offer[]; /** цена комплекта «от» — только если четыре шины действительно есть */ set?: number }

const n1 = (x: number) => x.toLocaleString("ru-RU", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const n0 = (x: number) => Math.round(x).toLocaleString("ru-RU");
const nd = (x: number) => x.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const signed = (x: number, f = n1) => (Math.abs(x) < 0.05 ? "0" : (x > 0 ? "+" : "−") + f(Math.abs(x)));
const rub = (x: number) => x.toLocaleString("ru-RU") + " ₽";
const plural = (n: number, a: string, b: string, c: string) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const models = (n: number) => `${n} ${plural(n, "модель", "модели", "моделей")}`;
const shift = (x: number) => (Math.abs(x) < 0.05 ? "без изменений" : `${x > 0 ? "ближе" : "дальше"} на ${n1(Math.abs(x))} мм`);
const keyOf = (z: Size) => `${z.width}-${z.profile}-${z.diameter}`;
const near = (list: number[], x: number) => list.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

const Icon = ({ d, size = 16, w = 2 }: { d: string; size?: number; w?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const RING = "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18";
const VERDICT: Record<Verdict, { cls: string; icon: string; title: string; text: string }> = {
  ok: { cls: "", icon: `${RING}M8.5 12.2l2.4 2.4 4.6-4.9`, title: "Подходит", text: "Разница в пределах 1,5 % — оптимально." },
  acceptable: { cls: s.warn, icon: "M12 4l9 15.5H3zM12 10v4.5M12 17.2v.1", title: "Допустимо, проверьте арки", text: "Разница от 1,5 до 3 % допустима, если шина не задевает арки и подвеску." },
  bad: { cls: s.bad, icon: `${RING}M9 9l6 6M15 9l-6 6`, title: "Не рекомендуем", text: "Разница больше 3 % — спидометр, ABS и ESP будут ошибаться." },
};

/** Ближайший метрический размер из списков калькулятора */
const toMetric = (v: Size): Size => ({ width: near(CALC_WIDTHS, v.width), profile: near(CALC_PROFILES, v.profile), diameter: near(CALC_DIAMS, v.diameter) });
/** Диаметр шины заметно больше диска — иначе такого колеса не бывает */
const fits = (od: number, d: number) => od * 25.4 > d * 25.4 + 50;
/** Ближайший дюймовый размер по наружному диаметру и ширине */
function toUs(v: Size): Size {
  const d = US_DIAMS.includes(v.diameter) ? v.diameter : 15;
  return usSize(near(US_OD.filter((x) => fits(x, d)), geometry(v).outer / 25.4), near(US_W, v.width / 25.4), d);
}

/** Поле «− значение +»: список целиком и шаг на соседнее значение */
function Param({ id, label, value, options, fmt = String, onChange }: { id: string; label: string; value: number; options: number[]; fmt?: (x: number) => string; onChange: (x: number) => void }) {
  const i = options.indexOf(value);
  return (
    <div className={s.param}>
      <label htmlFor={id}>{label}</label>
      <div className={s.stp}>
        <button type="button" aria-label={`${label}: меньше`} disabled={i <= 0} onClick={() => onChange(options[i - 1])}>−</button>
        <select id={id} value={value} onChange={(e) => onChange(+e.target.value)}>{options.map((x) => <option key={x} value={x}>{fmt(x)}</option>)}</select>
        <button type="button" aria-label={`${label}: больше`} disabled={i >= options.length - 1} onClick={() => onChange(options[i + 1])}>+</button>
      </div>
    </div>
  );
}

function SizeEditor({ w, v, r, rimsOn, quick, onSize, onRim }: { w: "a" | "b"; v: Size; r: Rim; rimsOn: boolean; quick: Size[]; onSize: (v: Size) => void; onRim: (r: Rim) => void }) {
  const us = v.us;
  const who = w === "a" ? "Штатное колесо" : "Новое колесо";
  // сменили диаметр шины или диска так, что они не сочетаются, — второе значение подтягивается
  const setUs = (od: number, width: number, d: number, by: "od" | "d") => {
    if (!fits(od, d)) {
      if (by === "d") od = US_OD.find((x) => fits(x, d)) ?? od;
      else d = [...US_DIAMS].reverse().find((x) => fits(od, x)) ?? d;
    }
    onSize(usSize(od, width, d));
  };
  return (
    <fieldset className={s.ed} data-w={w}>
      <legend className="sr-only">{who}</legend>
      <div className={s.edTitle}>
        <i className={`${s.dot} ${w === "b" ? s.b : ""}`} /><span className={s.nm}>{who}</span><span className={s.nmM}>{sizeName(v)}</span>
        <button type="button" className={`${s.linkbtn} ${s.fmt}`} onClick={() => onSize(us ? toMetric(v) : toUs(v))}>{us ? "Метрический размер" : "Дюймовый размер, 31×10.5"}</button>
      </div>
      <div className={s.params}>
        {us ? (
          <>
            <Param id={`${w}o`} label="Диаметр, ″" value={us.od} options={US_OD.filter((x) => fits(x, v.diameter))} onChange={(x) => setUs(x, us.w, v.diameter, "od")} />
            <Param id={`${w}u`} label="Ширина, ″" value={us.w} options={US_W} fmt={nd} onChange={(x) => setUs(us.od, x, v.diameter, "od")} />
            <Param id={`${w}d`} label="Диск" value={v.diameter} options={US_DIAMS.filter((x) => fits(us.od, x))} fmt={(x) => `R${x}`} onChange={(x) => setUs(us.od, us.w, x, "d")} />
          </>
        ) : (
          <>
            <Param id={`${w}w`} label="Ширина" value={v.width} options={CALC_WIDTHS} onChange={(x) => onSize({ ...v, width: x })} />
            <Param id={`${w}p`} label="Профиль" value={v.profile} options={CALC_PROFILES} onChange={(x) => onSize({ ...v, profile: x })} />
            <Param id={`${w}d`} label="Диаметр" value={v.diameter} options={CALC_DIAMS} fmt={(x) => `R${x}`} onChange={(x) => onSize({ ...v, diameter: x })} />
          </>
        )}
      </div>
      {rimsOn && (
        <div className={`${s.params} ${s.two}`}>
          <Param id={`${w}j`} label="Ширина диска" value={r.j} options={RIM_J} fmt={(x) => `${nd(x)}J`} onChange={(j) => onRim({ ...r, j })} />
          <Param id={`${w}e`} label="Вылет" value={r.et} options={RIM_ET} fmt={(x) => `ET${x}`} onChange={(et) => onRim({ ...r, et })} />
        </div>
      )}
      {quick.length > 0 && (
        <div className={s.quick}>
          <span className={s.lbl}>Частые:</span>
          {quick.map((x) => <button key={keyOf(x)} type="button" className={s.chip} onClick={() => onSize(x)}>{sizeName(x)}</button>)}
        </div>
      )}
    </fieldset>
  );
}

/** Вердикт со шкалой 0–5 % */
function Answer({ sa, sb, c }: { sa: Size; sb: Size; c: Comparison }) {
  const same = sizeParam(sa) === sizeParam(sb);
  const v = VERDICT[c.verdict];
  const mm = c.b.outer - c.a.outer;
  return (
    <div className={`${s.answer} ${same ? "" : v.cls}`} aria-live="polite">
      <h2><Icon d={same ? VERDICT.ok.icon : v.icon} size={26} /><span>{same ? "Тот же размер" : v.title}</span></h2>
      <div className={s.meter} aria-hidden="true">
        <div className={s.scale}><span className={s.z1} /><span className={s.z2} /><span className={s.z3} /><i style={{ left: `${(Math.min(Math.abs(c.diffPct), 5) / 5) * 100}%` }} /></div>
        <div className={s.scaleLbl}><span>0</span><span>1,5 %</span><span><span>3 %</span><span>5 %</span></span></div>
      </div>
      <p className={s.why}>{same ? "Размеры совпадают — сравнивать нечего. Поменяйте новое колесо."
        : <>{sizeName(sb)} вместо {sizeName(sa)}: {Math.abs(mm) < 0.5 ? "диаметр колеса почти тот же" : `колесо ${mm > 0 ? "больше" : "меньше"} на ${n0(Math.abs(mm))} мм`}, это {signed(c.diffPct)} %. {v.text}</>}</p>
    </div>
  );
}

/** «Что изменится» — расчёт словами: то, что водитель заметит сам */
function Changes({ sa, sb, c, speed }: { sa: Size; sb: Size; c: Comparison; speed: number }) {
  const real = realSpeed(speed, c.a, c.b);
  const dw = sb.width - sa.width;
  const facts: [string, string][] = [
    ["M12 19V5M6 11l6-6 6 6", Math.abs(c.clearance) < 0.5 ? "Высота машины не изменится." : `Машина станет ${c.clearance > 0 ? "выше" : "ниже"} на ${n1(Math.abs(c.clearance))} мм.`],
    ["M4 17a8 8 0 1 1 16 0M12 17l4-6", Math.abs(real - speed) < 0.1 ? "Спидометр будет показывать как раньше." : `На приборе ${speed} км/ч — на деле ${n1(real)} км/ч.`],
    ["M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4", Math.abs(dw) < 0.5 ? "Ширина шины та же." : `Шина ${dw > 0 ? "шире" : "уже"} на ${n0(Math.abs(dw))} мм.`],
  ];
  return (
    <div className={s.changes}>
      <h3>Что изменится в машине</h3>
      <ul className={s.facts}>{facts.map(([d, t]) => <li key={d}><Icon d={d} /><span>{t}</span></li>)}</ul>
    </div>
  );
}

const Wheel = () => <svg viewBox="0 0 52 52" width="52" height="52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="#2B333B" /><circle cx="26" cy="26" r="13" fill="#CBD2D9" /><circle cx="26" cy="26" r="3" fill="#7B8794" /></svg>;

/** Следующий шаг: шины нового размера из наличия, одна жёлтая кнопка */
function Buy({ sa, sb, catalog, alts }: { sa: Size; sb: Size; catalog: CalcSize[]; alts: ReturnType<typeof alternatives> }) {
  const cat = sb.us ? undefined : catalog.find((x) => keyOf(x) === keyOf(sb));
  if (cat) {
    return (
      <div className={s.buybox}>
        <h3>Шины {sizeName(sb)} в наличии</h3>
        {cat.set !== undefined && <p className={s.buyMore}>Комплект из 4 шин — от {rub(cat.set)}, монтаж на наших точках</p>}
        {cat.offers.map((o) => (
          <Link key={o.slug} className={s.prod} href={`/shina/${o.slug}/`}>
            {o.photo ? <TirePhoto src={o.photo} alt="" size={52} fallback={<Wheel />} /> : <Wheel />}
            <span><span className={s.nm}>{o.name}</span><span className={s.meta}>{o.kind}</span></span>
            <span className={s.pr}><b>{rub(o.price)}</b><span>в наличии</span></span>
          </Link>
        ))}
        <Link className="btn btn-primary" href={`/shiny/${sizeSlug(sb)}/`}>{cat.models > cat.offers.length ? `Все ${models(cat.models)} ${sizeName(sb)}` : `Показать шины ${sizeName(sb)}`}</Link>
      </div>
    );
  }
  return (
    <div className={s.buybox}>
      <h3>Шин {sizeName(sb)} сейчас нет в наличии</h3>
      {alts.length ? (
        <>
          {alts.slice(0, 2).map((x) => (
            <Link key={keyOf(x)} className={`${s.prod} ${s.noimg}`} href={`/shiny/${sizeSlug(x)}/`}>
              <span><span className={s.nm}>{sizeName(x)}</span><span className={s.meta}>{signed(x.diffPct)} % к {sizeName(sa)}, {models(x.models)}</span></span>
              <span className={s.pr}><b>от {rub(x.min)}</b><span>в наличии</span></span>
            </Link>
          ))}
          <a className="btn btn-primary" href="#blizkie">Близкие размеры в наличии: {alts.length}</a>
        </>
      ) : (
        <>
          <p className="small muted">Близких размеров в пределах 3 % в каталоге тоже нет.</p>
          <Link className="btn btn-primary" href="/shiny/">Открыть каталог шин</Link>
        </>
      )}
    </div>
  );
}

const GA = (v: number) => ((150 + (Math.min(v, 220) / 220) * 240) * Math.PI) / 180;
const gp = (v: number, r: number) => [150 + r * Math.cos(GA(v)), 150 + r * Math.sin(GA(v))].map((x) => +x.toFixed(1));
const deg = (v: number) => (GA(v) * 180) / Math.PI;

/** Спидометр: белая стрелка — прибор, жёлтая метка — настоящая скорость */
function Speedometer({ c, speed, setSpeed }: { c: Comparison; speed: number; setSpeed: (v: number) => void }) {
  const real = realSpeed(speed, c.a, c.b);
  const d = real - speed;
  const [x1, y1] = gp(Math.min(speed, real), 134);
  const [x2, y2] = gp(Math.max(speed, real), 134);
  return (
    <section className={s.block}>
      <h2>Что покажет спидометр</h2>
      <p className={s.sub}>Прибор считает обороты колеса. Колесо другого диаметра проходит за оборот другой путь, поэтому цифра на приборе расходится с настоящей скоростью.</p>
      <div className={s.speed}>
        <svg className={s.gauge} viewBox="0 0 300 300" role="img" aria-label={`На приборе ${speed} км/ч, на деле ${n1(real)} км/ч`}>
          <circle cx="150" cy="150" r="148" fill="#1F2933" />
          {Array.from({ length: 23 }, (_, i) => i * 10).map((v) => {
            const big = v % 20 === 0;
            const [ax, ay] = gp(v, 128);
            const [bx, by] = gp(v, big ? 112 : 119);
            const [tx, ty] = gp(v, 94);
            return <g key={v}><line x1={ax} y1={ay} x2={bx} y2={by} stroke={big ? "#E4E7EB" : "#7B8794"} strokeWidth={big ? 2.5 : 1.5} />{big && <text x={tx} y={ty + 5} textAnchor="middle" fontSize="14" fontWeight="600" fill="#CBD2D9">{v}</text>}</g>;
          })}
          {Math.abs(d) >= 0.05 && <path d={`M${x1} ${y1}A134 134 0 0 1 ${x2} ${y2}`} fill="none" stroke="#F2B705" strokeWidth="6" />}
          <g className={s.real} style={{ transformOrigin: "150px 150px", transform: `rotate(${deg(real).toFixed(2)}deg)` }}><path d="M279 150 L293 142 L293 158 Z" fill="#F2B705" /></g>
          <g className={s.needle} style={{ transformOrigin: "150px 150px", transform: `rotate(${deg(speed).toFixed(2)}deg)` }}><path d="M128 150 L258 150" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /></g>
          <circle cx="150" cy="150" r="13" fill="#0F151B" stroke="#52606D" strokeWidth="2" />
          <text x="150" y="222" textAnchor="middle" fontSize="13" fill="#9AA5B1">на деле, км/ч</text>
          <text x="150" y="256" textAnchor="middle" fontSize="32" fontWeight="700" fill="#fff">{n1(real)}</text>
        </svg>
        <div className={s.speedCtl}>
          <label className={s.speedNow} htmlFor="spd">На приборе <b>{speed}</b> км/ч</label>
          <input id="spd" className={s.range} type="range" min={20} max={200} step={5} value={speed} onChange={(e) => setSpeed(+e.target.value)} />
          <div className={s.chips} role="group" aria-label="Быстрый выбор скорости">
            {([["Город", 60], ["Трасса", 90], ["Магистраль", 130]] as const).map(([t, x]) => <button key={x} type="button" className={s.chip} aria-pressed={speed === x} onClick={() => setSpeed(x)}>{t} {x}</button>)}
          </div>
          <p className={s.speedReal}>{Math.abs(d) < 0.05 ? "На деле столько же: спидометр показывает как раньше."
            : <>На деле <b>{n1(real)} км/ч</b> — на {n1(Math.abs(d))} км/ч {d > 0 ? "быстрее" : "медленнее"}, чем показывает прибор <span className="muted">({signed((real / speed - 1) * 100)} %)</span>.</>}</p>
          <p className="small muted">Без учёта заводской погрешности спидометра, давления и износа шин.</p>
        </div>
      </div>
    </section>
  );
}

/** Ссылка на это сравнение: размеры и диски уже в адресе страницы */
function CopyLink() {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setDone(true); setTimeout(() => setDone(false), 2500); } catch { /* буфер недоступен — адрес и так в строке браузера */ }
  };
  return <button type="button" className={`btn btn-quiet ${s.btn}`} onClick={copy}>{done ? "Ссылка скопирована" : "Скопировать ссылку на сравнение"}</button>;
}

export default function Calculator({ initialA, initialB, initialRims, catalog }: {
  initialA: Size; initialB: Size; initialRims: { on: boolean; a: Rim; b: Rim } | null; catalog: CalcSize[];
}) {
  const [sa, setA] = useState(initialA);
  const [sb, setB] = useState(initialB);
  const [rimsOn, setRimsOn] = useState(initialRims?.on ?? false);
  const [ra, setRa] = useState<Rim>(initialRims?.a ?? defaultRim(initialA));
  const [rb, setRb] = useState<Rim>(initialRims?.b ?? defaultRim(initialB));
  const [tab, setTab] = useState<Tab>("compare");
  const [speed, setSpeed] = useState(100);
  const [altD, setAltD] = useState<number | null>(null);
  const [edit, setEdit] = useState<"a" | "b">("b");
  const [sheet, setSheet] = useState(false);
  const mobile = useMobile();
  const tool = useRef<HTMLElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  const open = mobile && sheet;

  const sync = (na: Size, nb: Size, on: boolean, a: Rim, b: Rim) => {
    // ссылкой можно поделиться; такие URL закрыты от индексации (canonical — на чистую страницу)
    const q = `?a=${sizeParam(na)}&b=${sizeParam(nb)}` + (on ? `&rim=1&ra=${a.j}-${a.et}&rb=${b.j}-${b.et}` : "");
    window.history.replaceState(null, "", q);
  };
  const setSizes = (na: Size, nb: Size, a = ra, b = rb) => {
    // диск по умолчанию следует за размером, пока диски не включены
    const a2 = rimsOn ? a : defaultRim(na);
    const b2 = rimsOn ? b : defaultRim(nb);
    setA(na); setB(nb); setRa(a2); setRb(b2);
    sync(na, nb, rimsOn, a2, b2);
  };
  const setRims = (on: boolean, a: Rim, b: Rim) => {
    setRimsOn(on); setRa(a); setRb(b);
    if (on !== rimsOn) setTab(on ? "seat" : tab === "seat" ? "compare" : tab);
    sync(sa, sb, on, a, b);
  };

  // выбор размера: на телефоне — шторка снизу, на компьютере — фокус на поле
  const onEdit = (w: "a" | "b") => {
    setEdit(w);
    if (mobile) { setSheet(true); tool.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }
    else (document.getElementById(`${w}w`) ?? document.getElementById(`${w}o`))?.focus();
  };
  const close = () => { setSheet(false); document.getElementById(`chip-${edit}`)?.focus({ preventScroll: true }); };
  useEffect(() => {
    if (!open) return;
    done.current?.focus({ preventScroll: true });
    const before = document.body.style.paddingBottom;
    document.body.style.paddingBottom = "64dvh"; // чтобы страницу под шторкой можно было докрутить
    return () => { document.body.style.paddingBottom = before; };
  }, [open]);

  const c = compare(sa, sb);
  const popular = useMemo(() => catalog.filter((x) => CALC_WIDTHS.includes(x.width) && CALC_PROFILES.includes(x.profile)).sort((a, b) => b.models - a.models).slice(0, 7).map((x): Size => ({ width: x.width, profile: x.profile, diameter: x.diameter })), [catalog]);
  const quick = (v: Size) => popular.filter((x) => keyOf(x) !== keyOf(v)).slice(0, 6);
  const alts = useMemo(() => alternatives(sa, catalog), [sa, catalog]);
  const altDiams = [...new Set(alts.map((x) => x.diameter))].sort((x, y) => x - y);
  const altF = altD !== null && altDiams.includes(altD) ? altD : null;
  const altAll = alts.filter((x) => altF === null || x.diameter === altF);
  const ts = tireShift(sa, sb, rimsOn ? ra : undefined, rimsOn ? rb : undefined);
  const rs = rimShift(ra, rb);
  const st = seat(sb, rb);
  const rows: [string, number, number, (x: number) => string][] = [
    ["Ширина шины, мм", sa.width, sb.width, n0],
    ["Высота профиля, мм", c.a.sidewall, c.b.sidewall, n1],
    ["Диаметр диска, мм", c.a.rim, c.b.rim, n1],
    ["Наружный диаметр, мм", c.a.outer, c.b.outer, n1],
    ["Длина окружности, мм", c.a.circumference, c.b.circumference, n1],
    ["Оборотов на 1 км", c.a.revsPerKm, c.b.revsPerKm, n1],
    ...(rimsOn ? ([["Ширина диска, мм", ra.j * 25.4, rb.j * 25.4, n1], ["Вылет ET, мм", ra.et, rb.et, n0]] as [string, number, number, (x: number) => string][]) : []),
  ];

  return (
    <div className={s.calc}>
      <section className={s.tool} ref={tool} aria-label="Сравнение размеров">
        <div className={s.mainCol}>
          <Scene tab={tab} setTab={setTab} sa={sa} sb={sb} c={c} rimsOn={rimsOn} ra={ra} rb={rb} onEdit={onEdit} />
          <Answer sa={sa} sb={sb} c={c} />
        </div>
        <div className={s.side}>
          <div className={`${s.config} ${s.sheet} ${open ? s.open : ""}`} id="calc-config" data-edit={edit} inert={mobile && !sheet} onKeyDown={(e) => { if (e.key === "Escape" && open) close(); }}>
            <div className={s.sheetHead}>
              <div className={s.seg} role="group" aria-label="Какое колесо меняем">
                <button type="button" aria-pressed={edit === "a"} onClick={() => setEdit("a")}><i className={s.dot} />Штатное</button>
                <button type="button" aria-pressed={edit === "b"} onClick={() => setEdit("b")}><i className={`${s.dot} ${s.b}`} />Новое</button>
              </div>
              <button type="button" ref={done} className="btn btn-secondary btn-sm" onClick={close}>Готово</button>
            </div>
            <SizeEditor w="a" v={sa} r={ra} rimsOn={rimsOn} quick={quick(sa)} onSize={(x) => setSizes(x, sb)} onRim={(x) => setRims(true, x, rb)} />
            <SizeEditor w="b" v={sb} r={rb} rimsOn={rimsOn} quick={quick(sb)} onSize={(x) => setSizes(sa, x)} onRim={(x) => setRims(true, ra, x)} />
            <div className={s.configFoot}>
              <label className={s.check}><input type="checkbox" checked={rimsOn} onChange={(e) => setRims(e.target.checked, ra, rb)} /> Учитывать диски: ширина J и вылет ET</label>
              <button type="button" className={s.iconbtn} title="Поменять размеры местами" onClick={() => setSizes(sb, sa, rb, ra)}>
                <Icon d="M7 4v16M7 4l-3 3M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3" size={18} w={1.7} /><span className="sr-only">Поменять размеры местами</span>
              </button>
            </div>
          </div>
          <Changes sa={sa} sb={sb} c={c} speed={speed} />
          <Buy sa={sa} sb={sb} catalog={catalog} alts={alts} />
        </div>
      </section>

      <Speedometer c={c} speed={speed} setSpeed={setSpeed} />

      <section className={s.block} id="blizkie">
        <h2>Близкие размеры, которые есть в наличии</h2>
        <p className={s.sub}>{alts.length ? `В пределах 3 % от наружного диаметра ${sizeName(sa)}. «Сравнить» подставит размер в калькулятор.` : `В каталоге нет размеров в пределах 3 % от ${sizeName(sa)}.`}</p>
        {altDiams.length > 1 && (
          <div className={s.chips} role="group" aria-label="Посадочный диаметр">
            <button type="button" className={s.chip} aria-pressed={altF === null} onClick={() => setAltD(null)}>Все</button>
            {altDiams.map((d) => <button key={d} type="button" className={s.chip} aria-pressed={altF === d} onClick={() => setAltD(d)}>R{d}</button>)}
          </div>
        )}
        <div className={s.alts}>
          {altAll.slice(0, 24).map((x) => {
            const cur = !sb.us && keyOf(x) === keyOf(sb);
            return (
              <div key={keyOf(x)} className={s.alt}>
                <span><span className={s.sz}>{sizeName(x)}</span><span className={s.od}>Ø {n1(x.outer)} мм</span></span>
                <span className={`${s.tag} ${Math.abs(x.diffPct) <= 1.5 ? s.ok : s.warn}`}>{signed(x.diffPct)} %</span>
                <Link className={s.price} href={`/shiny/${sizeSlug(x)}/`}><b>от {rub(x.min)}</b><span>{models(x.models)}<i> в наличии</i></span></Link>
                <button type="button" className={`btn btn-quiet btn-sm ${s.btn}`} disabled={cur} aria-label={`Сравнить ${sizeName(x)}`} onClick={() => { setSizes(sa, { width: x.width, profile: x.profile, diameter: x.diameter }); tool.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{cur ? "В сравнении" : "Сравнить"}</button>
              </div>
            );
          })}
        </div>
        {altAll.length > 24 && <p className="small muted" style={{ marginTop: 12 }}>Показаны 24 ближайших из {altAll.length}.</p>}
      </section>

      <section className={s.block}>
        <h2>Все цифры сравнения</h2>
        <div className={s.report}>
          <table className={s.tbl}>
            <thead><tr><th><span className="sr-only">Показатель</span></th><th>{sizeName(sa)}</th><th>{sizeName(sb)}</th><th>Разница</th></tr></thead>
            <tbody>
              {rows.map(([name, x, y, f]) => <tr key={name}><td>{name}</td><td>{f(x)}</td><td>{f(y)}</td><td>{signed(y - x, f)}</td></tr>)}
              <tr><td>Клиренс, мм</td><td /><td /><td>{signed(c.clearance)}</td></tr>
              <tr><td>Рекомендуемая ширина диска, ″</td><td>{c.a.rimWidth.map(nd).join("–")}</td><td>{c.b.rimWidth.map(nd).join("–")}</td><td /></tr>
            </tbody>
          </table>
          <div className={s.reportSide}>
            <div className={`${s.noteCard} ${s.score}`}><b>{similarity(sa, sb)}</b> из 100<p className="muted small">Сходство геометрии — наш индекс, не норматив: чем ближе диаметр и ширина, тем выше.</p></div>
            <div className={s.noteCard}><h3>Положение шины</h3>
              <p>К крылу: {shift(ts.outward)}. К подвеске: {shift(ts.inward)}. {rimsOn
                ? <>Край диска: наружу {signed(rs.outward)} мм, внутрь {signed(rs.inward)} мм.{st !== "ok" && <> <b>{st === "narrow" ? "Диск узковат" : "Диск широковат"} для {sizeName(sb)}.</b></>}</>
                : "Включите «Учитывать диски», чтобы посчитать сдвиг с шириной диска и вылетом."}</p>
            </div>
            <div className={s.noteCard}><h3>Важно</h3><p>Калькулятор считает геометрию по номинальным размерам. Арки, тормоза и подвеску конкретной машины он не знает — сверьтесь с допусками производителя автомобиля.</p></div>
          </div>
        </div>
        <div className={s.footActions}>
          <CopyLink />
          <Link className={`btn btn-quiet ${s.btn}`} href="/shinomontazh/ceny/">Цены на шиномонтаж</Link>
        </div>
      </section>
    </div>
  );
}
