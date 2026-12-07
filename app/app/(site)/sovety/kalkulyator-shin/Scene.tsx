"use client";
import { bulge, rimShift, seat, sizeName, type Comparison, type Geometry, type Rim, type Size } from "@/lib/tirecalc";
import s from "./calc.module.css";

export type Tab = "compare" | "overlay" | "seat";

const n1 = (x: number) => x.toLocaleString("ru-RU", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const signed = (x: number) => (Math.abs(x) < 0.05 ? "0" : (x > 0 ? "+" : "−") + n1(Math.abs(x)));

/** Колесо сбоку с объёмом: резина с градиентом, протектор по кругу, размер на боковине, диск со спицами */
function Wheel({ id, cx, ground, g, k, size, tone }: { id: string; cx: number; ground: number; g: Geometry; k: number; size: Size; tone: "a" | "b" }) {
  const R = (g.outer / 2) * k;
  const r = (g.rim / 2) * k;
  const cy = ground - R;
  const tr = (R + r) / 2; // середина боковины — по ней пишем размер
  return (
    <g className={s.wheel}>
      <ellipse cx={cx} cy={ground + 4} rx={R * 0.9} ry={6} className={s.shadow} />
      <circle cx={cx} cy={cy} r={R} fill="url(#tireGrad)" />
      <circle cx={cx} cy={cy} r={R - 3} className={s.tread} />
      <path id={`arc-${id}`} d={`M ${cx - tr} ${cy} A ${tr} ${tr} 0 0 1 ${cx + tr} ${cy}`} fill="none" />
      <text className={s.sideText}><textPath href={`#arc-${id}`} startOffset="50%" textAnchor="middle">{sizeName(size)}</textPath></text>
      <path id={`arcb-${id}`} d={`M ${cx - tr} ${cy} A ${tr} ${tr} 0 0 0 ${cx + tr} ${cy}`} fill="none" />
      <text className={s.sideBrand}><textPath href={`#arcb-${id}`} startOffset="50%" textAnchor="middle">ШИНТЕКА</textPath></text>
      <circle cx={cx} cy={cy} r={r} fill="url(#rimGrad)" className={tone === "a" ? s.rimA : s.rimB} />
      {Array.from({ length: 5 }, (_, i) => (
        <rect key={i} x={cx - r * 0.09} y={cy - r * 0.92} width={r * 0.18} height={r * 0.74} rx={r * 0.06} className={s.spoke} transform={`rotate(${i * 72} ${cx} ${cy})`} />
      ))}
      <circle cx={cx} cy={cy} r={r * 0.22} className={s.hubCap} />
    </g>
  );
}

/** Вертикальная размерная метка с подписью диаметра */
function Dim({ x, ground, h, label, left }: { x: number; ground: number; h: number; label: string; left?: boolean }) {
  return (
    <g className={s.dim}>
      <line x1={x} x2={x} y1={ground} y2={ground - h} />
      <line x1={x - 5} x2={x + 5} y1={ground - h} y2={ground - h} />
      <line x1={x - 5} x2={x + 5} y1={ground} y2={ground} />
      <text x={left ? x - 8 : x + 8} y={ground - h / 2} textAnchor={left ? "end" : "start"} dominantBaseline="middle">{label}</text>
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <radialGradient id="tireGrad" cx="45%" cy="40%" r="65%">
        <stop offset="0%" stopColor="#4A5560" />
        <stop offset="70%" stopColor="#262D35" />
        <stop offset="100%" stopColor="#11161B" />
      </radialGradient>
      <linearGradient id="rimGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#F5F7FA" />
        <stop offset="55%" stopColor="#B8C2CC" />
        <stop offset="100%" stopColor="#7B8794" />
      </linearGradient>
    </defs>
  );
}

function Compare({ sa, sb, c }: { sa: Size; sb: Size; c: Comparison }) {
  const ground = 300;
  const k = 250 / Math.max(c.a.outer, c.b.outer);
  const dh = c.b.outer - c.a.outer;
  return (
    <svg viewBox="0 0 560 330" className={s.svg} role="img" aria-label={`Сравнение ${sizeName(sa)} и ${sizeName(sb)}`}>
      <Defs />
      <line x1={10} x2={550} y1={ground} y2={ground} className={s.groundLine} />
      <Wheel id="a" cx={155} ground={ground} g={c.a} k={k} size={sa} tone="a" />
      <Wheel id="b" cx={405} ground={ground} g={c.b} k={k} size={sb} tone="b" />
      <Dim x={24} ground={ground} h={c.a.outer * k} label={`${n1(c.a.outer)}`} />
      <Dim x={536} ground={ground} h={c.b.outer * k} label={`${n1(c.b.outer)}`} left />
      <g className={s.plaque}>
        <rect x={215} y={12} width={130} height={26} rx={13} />
        <text x={280} y={29} textAnchor="middle">{Math.abs(dh) < 0.5 ? "Одинаковой высоты" : `Новое ${dh > 0 ? "выше" : "ниже"} на ${Math.round(Math.abs(dh))} мм`}</text>
      </g>
    </svg>
  );
}

function Overlay({ c }: { c: Comparison }) {
  const ground = 300;
  const k = 270 / Math.max(c.a.outer, c.b.outer);
  const ring = (g: Geometry, cls: string, dash?: boolean) => {
    const R = (g.outer / 2) * k;
    return (
      <g className={cls}>
        <circle cx={280} cy={ground - R} r={R} />
        <circle cx={280} cy={ground - R} r={(g.rim / 2) * k} strokeDasharray={dash ? "6 5" : undefined} className={s.ovRim} />
      </g>
    );
  };
  return (
    <svg viewBox="0 0 560 330" className={s.svg} role="img" aria-label="Наложение штатного и нового колеса">
      <line x1={10} x2={550} y1={ground} y2={ground} className={s.groundLine} />
      {ring(c.a, s.ovA, true)}
      {ring(c.b, s.ovB)}
      <g className={s.legendSvg}>
        <rect x={20} y={14} width={12} height={12} rx={3} className={s.lgA} /><text x={38} y={24}>штатное</text>
        <rect x={110} y={14} width={12} height={12} rx={3} className={s.lgB} /><text x={128} y={24}>новое</text>
      </g>
    </svg>
  );
}

const SEAT = { ok: "Ровная посадка", narrow: "Узкий диск", wide: "Широкий диск" };

/** Сечение сборки: полка диска (J) и шина над ней; выступ шины над полкой с каждой стороны */
function Section({ x, size, g, rim, k, label, tone }: { x: number; size: Size; g: Geometry; rim: Rim; k: number; label: string; tone: "a" | "b" }) {
  const base = 190;
  const rw = rim.j * 25.4 * k;
  const tw = size.width * k;
  const th = g.sidewall * k * 0.9;
  const st = seat(size, rim);
  return (
    <g>
      <text x={x} y={20} textAnchor="middle" className={s.secTitle}>{label}</text>
      <path d={`M ${x - rw / 2} ${base} L ${x - tw / 2} ${base - th * 0.55} Q ${x - tw / 2} ${base - th} ${x - tw / 2 + 12} ${base - th} L ${x + tw / 2 - 12} ${base - th} Q ${x + tw / 2} ${base - th} ${x + tw / 2} ${base - th * 0.55} L ${x + rw / 2} ${base}`} className={s.secTire} />
      <rect x={x - rw / 2} y={base} width={rw} height={14} rx={3} className={tone === "a" ? s.secRimA : s.secRimB} />
      <text x={x} y={base - th - 8} textAnchor="middle" className={s.secDim}>{size.width} мм</text>
      <text x={x} y={base + 30} textAnchor="middle" className={s.secDim}>{String(rim.j).replace(".", ",")}J · {Math.round(rim.j * 25.4)} мм</text>
      <text x={x} y={base + 48} textAnchor="middle" className={s.secDim}>выступ {n1(bulge(size, rim))} мм/сторона</text>
      <text x={x} y={base + 68} textAnchor="middle" className={st === "ok" ? s.secOk : s.secWarn}>{SEAT[st]}</text>
    </g>
  );
}

function SeatView({ sa, sb, c, ra, rb }: { sa: Size; sb: Size; c: Comparison; ra: Rim; rb: Rim }) {
  const k = 150 / Math.max(sa.width, sb.width, ra.j * 25.4, rb.j * 25.4);
  const rs = rimShift(ra, rb);
  // вид сверху: справа — наружу (крыло), слева — внутрь (подвеска); привалочная плоскость в x0
  const x0 = 300;
  const kt = 1.1;
  const rimRect = (r: Rim, cls: string) => {
    const center = x0 - r.et * kt; // центр диска внутри привалочной плоскости на ET
    const w = r.j * 25.4 * kt;
    return <rect x={center - w / 2} y={312} width={w} height={34} rx={4} className={cls} />;
  };
  return (
    <svg viewBox="0 0 560 420" className={s.svg} role="img" aria-label="Посадка шины на диск и вылет ET">
      <Section x={140} size={sa} g={c.a} rim={ra} k={k} label="Штатная сборка" tone="a" />
      <Section x={420} size={sb} g={c.b} rim={rb} k={k} label="Новая сборка" tone="b" />
      <line x1={20} x2={540} y1={292} y2={292} className={s.sep} />
      <text x={30} y={308} className={s.secDim}>← подвеска · внутрь</text>
      <text x={530} y={308} textAnchor="end" className={s.secDim}>наружу · крыло →</text>
      {rimRect(ra, s.topA)}
      {rimRect(rb, s.topB)}
      <line x1={x0} x2={x0} y1={300} y2={356} className={s.hubPlane} />
      <text x={x0} y={372} textAnchor="middle" className={s.secDim}>привалочная плоскость</text>
      <text x={30} y={404} className={s.secVal}>к крылу {signed(rs.outward)} мм</text>
      <text x={280} y={404} textAnchor="middle" className={s.secVal}>внутренний запас {signed(-rs.inward)} мм</text>
      <text x={530} y={404} textAnchor="end" className={s.secVal}>ET{ra.et} → ET{rb.et}</text>
    </svg>
  );
}

export function Scene({ tab, setTab, sa, sb, c, rimsOn, ra, rb }: {
  tab: Tab; setTab: (t: Tab) => void; sa: Size; sb: Size; c: Comparison; rimsOn: boolean; ra: Rim; rb: Rim;
}) {
  const close = Math.abs(c.diffPct) <= 1.5 ? "близко" : Math.abs(c.diffPct) <= 3 ? "в допуске" : "далеко";
  const rs = rimShift(ra, rb);
  const badge = tab === "seat"
    ? (Math.abs(rs.outward) < 0.05 ? "Край диска на месте" : `Диск ${rs.outward > 0 ? "ближе к крылу" : "дальше от крыла"} ${signed(rs.outward)} мм`)
    : `По диаметру ${close} ${signed(c.diffPct)}%`;
  const tabs: [Tab, string][] = [["compare", "Сравнение"], ["overlay", "Наложение"], ...(rimsOn ? ([["seat", "Посадка и ET"]] as [Tab, string][]) : [])];
  const dmm = c.b.outer - c.a.outer;
  return (
    <div className={s.scene}>
      <div className={s.sceneHead}>
        <div className={s.tabs} role="tablist" aria-label="Вид">
          {tabs.map(([t, l]) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{l}</button>)}
        </div>
        <span className={s.sceneBadge}>{badge}</span>
      </div>
      <div className={s.stage}>
        {tab === "compare" && <Compare sa={sa} sb={sb} c={c} />}
        {tab === "overlay" && <Overlay c={c} />}
        {tab === "seat" && rimsOn && <SeatView sa={sa} sb={sb} c={c} ra={ra} rb={rb} />}
      </div>
      <div className={s.sceneCards}>
        <div><span>Диаметр</span><b>{signed(dmm)} мм</b><small>{signed(c.diffPct)}%</small></div>
        <div><span>Клиренс</span><b>{signed(c.clearance)} мм</b><small>{c.clearance >= 0 ? "выше" : "ниже"}</small></div>
        <div><span>Скорость при 100</span><b>{n1(c.b.outer / c.a.outer * 100)}</b><small>км/ч реально</small></div>
      </div>
      {tab === "seat" && <p className={s.note}>Формы условные, масштаб общий.</p>}
    </div>
  );
}
