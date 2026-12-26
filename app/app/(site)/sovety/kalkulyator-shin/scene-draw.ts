/** Рисование поверх сцены калькулятора: силуэты машин, размерные линии, сечение «Посадка и ET», запасной вид без WebGL. Только числа и свои подписи — строк от посетителя здесь нет. */
import { compare, geometry, sizeName, tireShift, type Rim, type Size } from "@/lib/tirecalc";
import type { Car, ProfileRow, Spec, Stage, StageState, View } from "./wheel3d";
import s from "./calc.module.css";

export type Tab = "compare" | "overlay" | "car" | "seat";
export type CarType = "sedan" | "suv";
export interface SceneData { tab: Tab; car: CarType; sa: Size; sb: Size; ra: Rim; rb: Rim; mobile: boolean }

const n1 = (x: number) => x.toLocaleString("ru-RU", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const n0 = (x: number) => Math.round(x).toLocaleString("ru-RU");
const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Размеры условных кузовов, мм; ref — радиус колеса, под который нарисован силуэт */
const CARS: Record<CarType, Omit<Car, "k">> = {
  sedan: { wb: 2700, front: 920, rear: 1010, height: 1445, ref: 316 },
  suv: { wb: 2700, front: 960, rear: 910, height: 1705, ref: 350 },
};

export const spec = (z: Size, r: Rim): Spec => {
  const g = geometry(z);
  return { W: z.width, H: g.sidewall, Rr: g.rim / 2, J: r.j * 25.4, ET: r.et, label: sizeName(z) };
};

export function sceneState(d: SceneData): StageState {
  const m = d.mobile;
  const c = CARS[d.car];
  const pads = d.tab === "car" ? { l: 14, r: 14, t: m ? 44 : 60, b: m ? 16 : 34 }
    : d.tab === "overlay" ? { l: 20, r: 20, t: m ? 54 : 76, b: m ? 14 : 30 }
    : { l: m ? 10 : 44, r: m ? 10 : 44, t: m ? 44 : 60, b: m ? 12 : 30 };
  return { mode: d.tab === "seat" ? "compare" : d.tab, a: spec(d.sa, d.ra), b: spec(d.sb, d.rb), pads, car: { ...c, k: geometry(d.sa).outer / 2 / c.ref } };
}

/** Запасной вид без WebGL: те же положения и подписи, колёса — плоской схемой SVG */
export function flatStage(svg: SVGSVGElement, onFrame: (st: Stage) => void): Stage {
  let T: StageState | null = null;
  let V: View & { ox: number; gy: number };
  const api: Stage = {
    set(st) { T = st; draw(); }, pointer() {}, refreshText() {}, destroy() { ro.disconnect(); },
    project: (p) => [V.ox + p[0] * V.scale, V.gy - p[1] * V.scale],
    view: () => V,
  };
  function draw() {
    if (!T) return;
    const { width: W, height: H } = svg.getBoundingClientRect(), a = T.a, b = T.b, Ra = a.Rr + a.H, Rb = b.Rr + b.H, Rm = Math.max(Ra, Rb);
    let xa: number, xb: number, x0: number, x1: number, top: number;
    const ghost = 0;
    if (T.mode === "overlay") { xa = -Rm * 1.05; xb = Rm * 1.05; x0 = xa - Rm; x1 = xb + Rm; top = 2 * Rm; }
    else if (T.mode === "car") { const c = T.car; xa = (-c.wb / 2) * c.k; xb = (c.wb / 2) * c.k; x0 = -(c.wb / 2 + c.rear) * c.k; x1 = (c.wb / 2 + c.front) * c.k; top = c.height * c.k; }
    else { const gap = 0.3 * Rm; xa = -(Ra + gap / 2); xb = Rb + gap / 2; x0 = xa - Ra; x1 = xb + Rb; top = 2 * Rm; }
    const p = T.pads, aw = W - p.l - p.r, ah = H - p.t - p.b, scale = Math.min(aw / (x1 - x0), ah / top);
    V = { a, b, xa, xb, yaw: 0, scale, ghost, w: W, h: H, ox: p.l + aw / 2 - ((x0 + x1) / 2) * scale, gy: H - p.b };
    const wheel = (w: Spec, x: number, tone: string) => {
      const R = (w.Rr + w.H) * scale, r = (w.Rr + 17) * scale, cx = V.ox + x * scale, cy = V.gy - R, id = "fl" + tone, tr = (R + r) / 2;
      return `<g><ellipse cx="${cx}" cy="${V.gy + 3}" rx="${R * 0.85}" ry="5" fill="rgba(0,0,0,.45)"/>
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#flTire)"/><circle cx="${cx}" cy="${cy}" r="${R - 2}" fill="none" stroke="#0B0F13" stroke-width="4" stroke-dasharray="3 4"/>
        <path id="${id}" d="M ${cx - tr} ${cy} A ${tr} ${tr} 0 0 1 ${cx + tr} ${cy}" fill="none"/><text font-size="${Math.max(9, (R - r) * 0.42)}" font-weight="700" fill="#C3CBD3"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(w.label)}</textPath></text>
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#flRim)"/><circle cx="${cx}" cy="${cy}" r="${r * 0.86}" fill="#141A20"/>
        ${Array.from({ length: 5 }, (_, i) => `<rect x="${cx - r * 0.09}" y="${cy - r * 0.9}" width="${r * 0.18}" height="${r * 0.78}" rx="${r * 0.04}" fill="#B8C2CC" transform="rotate(${i * 72} ${cx} ${cy})"/>`).join("")}
        <circle cx="${cx}" cy="${cy}" r="${r * 0.24}" fill="#2A323B" stroke="#CBD2D9"/></g>`;
    };
    svg.innerHTML = `<defs><radialGradient id="flTire" cx="42%" cy="36%" r="70%"><stop offset="0" stop-color="#3B454F"/><stop offset=".7" stop-color="#20262D"/><stop offset="1" stop-color="#0E1216"/></radialGradient>
      <linearGradient id="flRim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F5F7FA"/><stop offset=".55" stop-color="#B8C2CC"/><stop offset="1" stop-color="#7B8794"/></linearGradient></defs>` + wheel(a, xa, "a") + wheel(b, xb, "b");
    onFrame(api);
  }
  const ro = new ResizeObserver(draw);
  ro.observe(svg);
  return api;
}


/** Свой нейтральный силуэт: седан и кроссовер, вид сбоку. Единицы — мм кузова, ось колёс на высоте ref. */
function carSvg(type: CarType) {
  if (type === "suv") {
    return `<ellipse class="${s.carShadow}" cx="20" cy="-6" rx="2500" ry="34"/>
      <circle class="${s.carWell}" cx="-1350" cy="350" r="404"/><circle class="${s.carWell}" cx="1350" cy="350" r="404"/>
      <path class="${s.carBody}" fill="url(#carPaint)" d="M-2205,335 L-1742,285 A398 398 0 1 0 -958,285 L958,285 A398 398 0 1 0 1742,285 L2225,300 C2290,318 2306,420 2306,560 C2306,800 2300,980 2240,1040 C2000,1105 1400,1165 985,1195 C870,1300 720,1545 520,1642 C200,1700 -700,1712 -1300,1684 C-1600,1668 -1840,1650 -1960,1600 C-2090,1420 -2200,1230 -2240,1105 C-2274,950 -2278,600 -2262,460 C-2257,392 -2242,352 -2205,335 Z"/>
      <path class="${s.carGlass}" d="M895,1214 C800,1300 660,1505 500,1590 C200,1642 -700,1656 -1250,1626 C-1500,1612 -1720,1596 -1840,1558 L-1950,1290 Z"/>
      <path class="${s.carLine}" d="M110,1630 L70,1232 L40,330 M-830,1648 L-870,1262 L-930,640 M895,1214 L860,300 M-958,430 L958,430"/>
      <path class="${s.carBody}" fill="url(#carPaint)" d="M150,1636 L80,1636 L45,1232 L112,1230 Z M-790,1652 L-860,1652 L-895,1262 L-828,1260 Z" style="stroke:none"/>
      <path class="${s.carLine}" d="M-1742,285 A398 398 0 1 0 -958,285 M958,285 A398 398 0 1 0 1742,285" style="stroke-width:5;stroke:rgba(11,16,21,.85)"/>
      <path class="${s.carLamp}" d="M2300,870 C2200,920 2090,940 2000,938 L2020,1000 C2130,1000 2236,975 2294,940 Z"/>
      <path class="${s.carLamp}" d="M-2262,1020 L-2150,1050 L-2120,1170 L-2222,1160 Z" style="fill:rgba(198,40,40,.75)"/>
      <rect class="${s.carLine}" x="-90" y="1110" width="150" height="26" rx="13"/><rect class="${s.carLine}" x="-1040" y="1140" width="150" height="26" rx="13"/>`;
  }
  return `<ellipse class="${s.carShadow}" cx="-40" cy="-6" rx="2500" ry="30"/>
    <circle class="${s.carWell}" cx="-1350" cy="316" r="362"/><circle class="${s.carWell}" cx="1350" cy="316" r="362"/>
    <path class="${s.carBody}" fill="url(#carPaint)" d="M-2290,250 L-1683,196 A356 356 0 1 0 -1017,196 L1017,196 A356 356 0 1 0 1683,196 L2180,212 C2242,224 2262,300 2264,420 C2266,560 2244,650 2200,702 C2050,792 1500,852 1070,905 C890,1012 630,1292 330,1392 C60,1446 -420,1446 -700,1392 C-1050,1300 -1360,1090 -1570,1012 C-1800,985 -2100,975 -2252,942 C-2332,902 -2352,700 -2342,560 C-2337,400 -2332,300 -2290,250 Z"/>
    <path class="${s.carGlass}" d="M935,925 C790,1012 580,1250 310,1345 C60,1392 -400,1392 -660,1345 C-930,1272 -1180,1102 -1370,1000 L-1290,965 Z"/>
    <path class="${s.carLine}" d="M70,1380 L30,948 M30,948 L10,240 M-1010,985 C-1040,800 -1010,620 -960,560 M935,925 L900,230 M2200,702 C1500,790 -1300,850 -2330,800"/>
    <path class="${s.carBody}" fill="url(#carPaint)" d="M130,1385 L60,1385 L20,948 L95,946 Z" style="stroke:none"/>
    <path class="${s.carLamp}" d="M2252,600 C2160,650 2040,672 1950,672 L1975,722 C2080,722 2190,700 2240,664 Z"/>
    <path class="${s.carLamp}" d="M-2340,800 L-2190,812 L-2150,905 L-2262,930 Z" style="fill:rgba(198,40,40,.75)"/>
    <rect class="${s.carLine}" x="-110" y="842" width="150" height="24" rx="12"/><rect class="${s.carLine}" x="-1090" y="862" width="150" height="24" rx="12"/>`;
}

export function drawCar(layer: SVGSVGElement, st: Stage, type: CarType) {
  const v = st.view(), k = (v.a.Rr + v.a.H) / CARS[type].ref;
  const g = st.project([(v.xa + v.xb) / 2, 0, 0]), z = v.scale * k;
  if (layer.dataset.car !== type) {
    layer.innerHTML = `<defs><linearGradient id="carPaint" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#2A333D"/><stop offset=".45" stop-color="#3B4651"/><stop offset=".62" stop-color="#55616E"/><stop offset="1" stop-color="#3E4955"/></linearGradient></defs><g>${carSvg(type)}</g>`;
    for (const el of layer.querySelectorAll("g *")) el.setAttribute("vector-effect", "non-scaling-stroke");
    layer.dataset.car = type;
  }
  layer.querySelector("g")!.setAttribute("transform", `translate(${g[0].toFixed(2)} ${g[1].toFixed(2)}) scale(${z.toFixed(5)} ${(-z).toFixed(5)})`);
  layer.style.opacity = String(Math.max(0, Math.min(1, 1 - Math.abs(v.yaw) * 14)));
}

/** Размерные линии и подпись «Новое выше на N мм» — SVG поверх колёс */
export function marksSvg(st: Stage, d: SceneData): string {
  const v = st.view(), P = st.project, a = v.a, b = v.b, Ra = a.Rr + a.H, Rb = b.Rr + b.H, c = compare(d.sa, d.sb);
  const cy = Math.cos(v.yaw), sy = Math.sin(Math.abs(v.yaw)), hwA = Ra * cy + (a.W / 2) * sy, hwB = Rb * cy + (b.W / 2) * sy;
  const L = (p: number[], q: number[], cls = "") => `<path class="${s.ln} ${cls}" d="M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}"/>`;
  const dh = c.b.outer - c.a.outer, dTxt = Math.abs(dh) < 0.5 ? "Одинаковой высоты" : `Новое ${dh > 0 ? "выше" : "ниже"} на ${n0(Math.abs(dh))} мм`;
  const pill = (x: number, y: number, t: string) => { const w = t.length * 7.6 + 22; x = Math.max(w / 2 + 6, Math.min(v.w - w / 2 - 6, x)); return `<rect class="${s.pill}" x="${x - w / 2}" y="${y - 14}" width="${w}" height="28" rx="14"/><text class="${s.pillT}" x="${x}" y="${y + 4.5}" text-anchor="middle">${t}</text>`; };
  let h = "";
  if (d.tab === "car") {
    const top = P([v.xb, 2 * Rb, 0]), dr = c.clearance;
    const t = Math.abs(dr) < 0.5 ? "Зазор в арке прежний" : `Шина ${dr > 0 ? "ближе к арке" : "дальше от арки"} на ${n1(Math.abs(dr))} мм`;
    const y = Math.max(22, top[1] - 0.34 * Rb * v.scale - 64);
    h += L([top[0], y + 14], [top[0], top[1] - 3], `${s.lnB} ${s.dash}`) + pill(top[0], y, t);
  } else if (v.ghost > 0.5) {
    const tA = P([0, 2 * Ra, 0]), tB = P([0, 2 * Rb, 0]), g0 = P([0, 0, 0]), sx = v.seamPx ?? tA[0], ext = Math.max(hwA, hwB) * v.scale + 18;
    const yTop = Math.min(tA[1], tB[1]) - 14, yMid = (yTop + g0[1]) / 2;
    h += L([tA[0] - ext, tA[1]], [sx, tA[1]], s.dash) + L([sx, tB[1]], [tB[0] + ext, tB[1]], `${s.lnB} ${s.dash}`);
    h += `<path d="M${sx.toFixed(1)} ${yTop}V${g0[1] + 6}" stroke="#fff" stroke-width="2"/><circle cx="${sx.toFixed(1)}" cy="${yMid}" r="17" fill="#fff"/><path d="M${sx - 4} ${yMid - 5}l-5 5 5 5M${sx + 4} ${yMid - 5}l5 5-5 5" fill="none" stroke="#1F2933" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    h += `<text x="${tA[0] - ext}" y="${tA[1] - 8}">штатное</text><text x="${tB[0] + ext}" y="${tB[1] - 8}" text-anchor="end">новое</text>`;
    h += pill(tA[0], Math.max(20, yTop - 22), dTxt);
  } else {
    const dim = (x: number, R: number, lab: string, cls: string, side: number) => {
      const p0 = P([x, 0, 0]), p1 = P([x, 2 * R, 0]), xm = p0[0], ym = (p0[1] + p1[1]) / 2;
      return L(p0, p1, cls) + L([xm - 5, p0[1]], [xm + 5, p0[1]], cls) + L([xm - 5, p1[1]], [xm + 5, p1[1]], cls) +
        `<text x="${xm + side * 9}" y="${ym}" text-anchor="middle" transform="rotate(-90 ${xm + side * 9} ${ym})" dy="${side < 0 ? 0 : 9}">${lab}</text>`;
    };
    const m = 16 / v.scale;
    if (!d.mobile) h += dim(v.xa - hwA - m, Ra, `${n0(2 * Ra)} мм`, "", -1) + dim(v.xb + hwB + m, Rb, `${n0(2 * Rb)} мм`, s.lnB, 1);
    const tA = P([v.xa, 2 * Ra, 0]), tB = P([v.xb, 2 * Rb, 0]), xm = (P([v.xa + hwA, 0, 0])[0] + P([v.xb - hwB, 0, 0])[0]) / 2;
    h += L(tA, [xm + 12, tA[1]], s.dash) + L([xm - 12, tB[1]], tB, `${s.lnB} ${s.dash}`);
    h += pill(xm, Math.max(20, Math.min(tA[1], tB[1]) - 24), dTxt);
  }
  return h;
}

/** «Посадка и ET»: сечения обеих сборок, совмещённые по привалочной плоскости. Шина — тем же профилем, что и в 3D. */
export function seatSvg(d: SceneData, W: number, H: number, profile: (w: Spec) => { rows: ProfileRow[] }): string {
  const A = spec(d.sa, d.ra), B = spec(d.sb, d.rb), Ro = Math.max(A.Rr + A.H, B.Rr + B.H);
  const xs = [-A.ET - A.W / 2, -A.ET + A.W / 2, -B.ET - B.W / 2, -B.ET + B.W / 2, -A.ET - A.J / 2 - 12, -B.ET + B.J / 2 + 12, 0];
  const x0 = Math.min(...xs) - 28, x1 = Math.max(...xs) + 28, rMin = Math.min(A.Rr, B.Rr) * 0.5, padT = 64, padB = 50;
  const k = Math.min((W - 40) / (x1 - x0), (H - padT - padB) / (Ro - rMin));
  const ox = W / 2 - ((x0 + x1) / 2) * k, X = (x: number) => ox + x * k, Y = (r: number) => H - padB - (r - rMin) * k;
  const part = (w: Spec, cls: string, rcls: string) => {
    const rows = profile(w).rows, o = -w.ET;
    const outer = rows.map((p) => `${X(o + p.z).toFixed(1)},${Y(p.r).toFixed(1)}`);
    const inner = rows.map((p) => { const th = p.t >= 1 ? 15 : 8 + 7 * p.t * p.t; return `${X(o + p.z - p.nz * th).toFixed(1)},${Y(p.r - p.nr * th).toFixed(1)}`; }).reverse();
    const j = w.J / 2, R = w.Rr;
    const rim = [[j + 10, R + 17], [j + 4, R + 3], [j, R], [j - 20, R - 3], [j - 32, R - 24], [-j + 38, R - 27], [-j + 24, R - 4], [-j, R], [-j - 4, R + 3], [-j - 10, R + 17]];
    const hub = [[j - 26, R - 24], [Math.min(j - 34, w.ET + 46), R * 0.72], [w.ET + 8, R * 0.56], [w.ET + 8, rMin]];
    const pl = (pts: number[][]) => pts.map(([z, r], i) => `${i ? "L" : "M"}${X(o + z).toFixed(1)} ${Y(r).toFixed(1)}`).join("");
    return `<polygon class="${cls}" points="${outer.join(" ")} ${inner.join(" ")}"/><path class="${rcls}" stroke-width="${Math.max(3, 5 * k)}" d="${pl(rim)}"/><path class="${rcls}" stroke-width="${Math.max(3, 5 * k)}" d="${pl(hub)}"/>`;
  };
  const ts = tireShift(d.sa, d.sb, d.ra, d.rb);
  const eA = [-A.ET - A.W / 2, -A.ET + A.W / 2], eB = [-B.ET - B.W / 2, -B.ET + B.W / 2], yT = Y(Ro) - 14, yM = (w: Spec) => Y(w.Rr + w.H * 0.5);
  const tick = (xa: number, xb: number, ya: number, yb: number) => `<path class="${s.ln}" d="M${X(xa)} ${ya}V${yT - 6}M${X(xb)} ${yb}V${yT - 6}"/><path d="M${X(xa)} ${yT}H${X(xb)}" stroke="#fff" stroke-width="2"/>`;
  const say = (x: number, near: string, far: string) => (Math.abs(x) < 0.05 ? "без изменений" : `${x > 0 ? near : far} на ${n1(Math.abs(x))} мм`);
  const yE = H - padB + 14, et = (w: Spec, cls: string, y: number) => `<path class="${cls}" stroke-width="1.5" d="M${X(-w.ET)} ${y - 5}V${y + 5}M${X(-w.ET)} ${y}H${X(0)}"/>`;
  const narrow = W < 520, pr = X(0) > W * 0.55;
  return `<text x="14" y="${narrow ? 20 : 26}">К подвеске: ${say(ts.inward, "ближе", "дальше")}</text><text x="${W - 14}" y="${narrow ? 40 : 26}" text-anchor="end">К крылу: ${say(ts.outward, "ближе", "дальше")}</text>
    ${part(A, s.seatA, s.seatRa)}${part(B, s.seatB, s.seatRb)}
    <path class="${s.plane}" d="M${X(0)} ${padT - 12}V${H - padB + 26}"/>
    ${tick(eA[0], eB[0], yM(A), yM(B))}${tick(eA[1], eB[1], yM(A), yM(B))}
    ${et(A, s.seatRa, yE)}${et(B, s.seatRb, yE + 10)}
    <text class="${s.t2}" x="${X(0) + (pr ? -10 : 10)}" y="${H - 8}" text-anchor="${pr ? "end" : "start"}">${narrow ? "привалочная плоскость" : `привалочная плоскость, вылет ET${d.ra.et} и ET${d.rb.et}`}</text>`;
}
