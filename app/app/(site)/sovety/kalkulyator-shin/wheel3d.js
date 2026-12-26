/* Рисующий блок шинного калькулятора: свой WebGL, без библиотек. Типы и описание — wheel3d.d.ts.
   Колесо строится по размерам в миллиметрах, готовых моделей и картинок нет. Подключает Scene.tsx через import() после первой отрисовки. */
export const WheelGL = (() => {
  "use strict";
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- рисунок протектора: сетка совпадает с канавками, поэтому канавки — настоящая геометрия ---------- */
  const NP = 64;                                              // шагов рисунка по окружности
  const PITCH = [0, 0.03, 0.17, 0.2, 0.35, 0.5, 0.53, 0.67, 0.7, 0.85]; // столбцы сетки внутри шага
  const H_MID = [1, 0, 0, 1, 1, 1, 1, 1, 1, 1];               // поперечная канавка средних шашек
  const H_SHO = [1, 1, 1, 1, 1, 1, 0, 0, 1, 1];               // плечевых (со сдвигом на полшага)
  const NC = NP * PITCH.length;
  const GROOVE = 8;                                           // глубина канавки, мм
  // ряды половины беговой дорожки: [доля полуширины, верх шашки?, тип поперечных канавок 0/1/2]
  const TREAD = [[0, 1, 0], [0.07, 1, 0], [0.13, 1, 0], [0.15, 0, 0], [0.23, 0, 0], [0.25, 1, 1], [0.37, 1, 1], [0.49, 1, 1], [0.6, 1, 1],
    [0.62, 0, 0], [0.68, 0, 0], [0.7, 1, 2], [0.85, 1, 2], [1, 1, 2]];
  const SHO_FADE = [1, 0.6];                        // плечевые канавки сходят на нет на боковине
  const NB = 8;                                               // точек на каждую кривую боковины

  const bez = (p0, c0, c1, p1, t) => {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * p0[0] + b * c0[0] + c * c1[0] + d * p1[0], a * p0[1] + b * c0[1] + c * c1[1] + d * p1[1]];
  };

  /** Сечение шины: ряды от наружного борта через беговую к внутреннему. z — вдоль оси (наружу +), r — радиус, мм */
  function profile(s) {
    const { W, H, Rr, J } = s;
    const Ro = Rr + H;
    const f = clamp((H / W - 0.3) / 0.4, 0, 1);
    const tw = W * (0.9 - 0.12 * f), hw = tw / 2, cd = 0.035 * tw;
    const P1 = [hw, Ro - cd];
    const P2 = [W / 2, Rr + H * 0.5];
    const P3 = [J / 2 + 3, Rr + Math.min(5, H * 0.15)];
    const dr1 = P1[1] - P2[1], dr2 = P2[1] - P3[1];
    const B1 = [P1, [hw + (W / 2 - hw) * 0.9, P1[1] - cd * 0.5 - dr1 * 0.05], [W / 2, P2[1] + dr1 * 0.55], P2];
    const B2 = [P2, [W / 2, P2[1] - dr2 * 0.55], [P3[0] + (W / 2 - P3[0]) * 0.15, P3[1] + dr2 * 0.3], P3];
    const half = [];
    for (const [x, top, lat] of TREAD) half.push({ z: x * hw, r: Ro - cd * x * x, x, top, lat, fade: 1, tread: 1 });
    for (let k = 1; k <= NB; k++) {
      const p = bez(...B1, k / NB), fade = SHO_FADE[k - 1] || 0;
      half.push({ z: p[0], r: p[1], x: 1 + Math.min(k, 2) * 0.05, top: 1, lat: 2, fade, tread: fade > 0 ? 1 : 0 });
    }
    for (let k = 1; k <= NB; k++) { const p = bez(...B2, k / NB); half.push({ z: p[0], r: p[1], x: 1.12, top: 1, lat: 0, fade: 0, tread: 0 }); }
    // доля пути по боковине: 0 у борта, 1 у края беговой
    const iP1 = TREAD.length - 1, last = half.length - 1;
    let len = 0; const acc = new Array(half.length).fill(0);
    for (let i = last - 1; i >= iP1; i--) { len += Math.hypot(half[i].z - half[i + 1].z, half[i].r - half[i + 1].r); acc[i] = len; }
    half.forEach((p, i) => { p.t = i <= iP1 ? 1 : acc[i] / len; });
    const rows = [];
    for (let i = last; i >= 0; i--) rows.push({ ...half[i], side: 1 });
    for (let i = 1; i <= last; i++) rows.push({ ...half[i], z: -half[i].z, side: -1 });
    for (let i = 0; i < rows.length; i++) {
      const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)];
      const dz = b.z - a.z, dr = b.r - a.r, l = Math.hypot(dz, dr) || 1;
      rows[i].nz = dr / l; rows[i].nr = -dz / l;
    }
    return { rows, tw, Ro, sideLen: len, rMid: (P1[1] + P3[1]) / 2 };
  }

  /* ---------- сетки: 12 чисел на вершину — позиция, нормаль, A(4), B(2) ---------- */
  const STRIDE = 12;
  const COLS = NC + 1;
  let tireIndex = null;
  function tireIndices(nRows) {
    if (tireIndex && tireIndex.rows === nRows) return tireIndex.data;
    const d = new Uint16Array((nRows - 1) * NC * 6);
    let k = 0;
    for (let i = 0; i < nRows - 1; i++) for (let c = 0; c < NC; c++) {
      const a = i * COLS + c, b = a + 1, e = a + COLS, g = e + 1;
      d[k++] = a; d[k++] = e; d[k++] = b; d[k++] = b; d[k++] = e; d[k++] = g;
    }
    tireIndex = { rows: nRows, data: d };
    return d;
  }
  /** Шина: A = (угол, доля боковины t, глубина канавки 0…1, вид: 0 протектор / 1 наружная боковина / 2 внутренняя), B = (шаг рисунка, поперёк −1…1) */
  function buildTire(s, out) {
    const { rows } = profile(s);
    const n = rows.length;
    const need = n * COLS * STRIDE;
    const v = out && out.length === need ? out : new Float32Array(need);
    let o = 0;
    for (let i = 0; i < n; i++) {
      const p = rows[i];
      const shear = (TAU / NP) * 0.9 * Math.min(p.x, 1.12);
      const kind = p.tread ? 0 : p.side > 0 ? 1 : 2;
      for (let c = 0; c < COLS; c++) {
        const m = c % PITCH.length, pitch = Math.floor(c / PITCH.length) + PITCH[m];
        const th = (pitch / NP) * TAU + shear;
        const h = p.top ? (p.lat === 0 ? 1 : p.lat === 1 ? H_MID[m] : H_SHO[m]) : 0;
        const dep = p.fade * (1 - h);
        const r = p.r - GROOVE * dep * p.nr, z = p.z - GROOVE * dep * p.nz;
        const cs = Math.cos(th), sn = Math.sin(th);
        v[o++] = r * cs; v[o++] = r * sn; v[o++] = z;
        v[o++] = p.nr * cs; v[o++] = p.nr * sn; v[o++] = p.nz;
        v[o++] = th; v[o++] = p.t; v[o++] = dep; v[o++] = kind;
        v[o++] = pitch; v[o++] = p.x * p.side;
      }
    }
    return { v, idx: tireIndices(n), rows: n };
  }

  /* ---------- диск: обод, 5 сдвоенных спиц, ступица, тормозной диск, суппорт ---------- */
  const M_SILVER = 0, M_PAINT = 1, M_BRAKE = 2, M_CALIPER = 3, M_CAP = 4, M_BLACK = 5, M_HUB = 6, M_LIP = 7;
  function rimDims(s) {
    const zf = s.J / 2 + 11;                                   // наружная плоскость закраины
    const rh = 0.2 * s.Rr + 30;                                // радиус ступичной части
    const zh = clamp(s.ET + 28, -s.J / 2 + 34, zf - 7);        // лицо ступицы: глубже при большом вылете
    return { zf, rh, zh, Rf: s.Rr + 17, zd: zh - 44 };
  }
  function buildRim(s) {
    const V = [], I = [];
    const { Rr, J } = s, { zf, rh, zh, Rf, zd } = rimDims(s);
    const vert = (x, y, z, nx, ny, nz, mat) => { V.push(x, y, z, nx, ny, nz, mat, 0, 0, 0, 0, 0); return V.length / STRIDE - 1; };
    // тело вращения по точкам (r, z); нормаль — слева от направления обхода
    const lathe = (pts, mat, seg = 72, flip = false) => {
      const nn = pts.map((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1, k = flip ? -1 : 1;
        return [(dz / l) * k, (-dr / l) * k];
      });
      const base = V.length / STRIDE;
      for (let i = 0; i < pts.length; i++) for (let c = 0; c <= seg; c++) {
        const th = (c / seg) * TAU, cs = Math.cos(th), sn = Math.sin(th);
        vert(pts[i][0] * cs, pts[i][0] * sn, pts[i][1], nn[i][0] * cs, nn[i][0] * sn, nn[i][1], mat);
      }
      for (let i = 0; i < pts.length - 1; i++) for (let c = 0; c < seg; c++) {
        const a = base + i * (seg + 1) + c, b = a + 1, e = a + seg + 1, g = e + 1;
        I.push(a, e, b, b, e, g);
      }
    };
    // лента между двумя ломаными; нормаль считается по граням и выравнивается по ref
    const strip = (A, B, mat, ref) => {
      const base = V.length / STRIDE, n = A.length;
      for (let i = 0; i < n; i++) {
        const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
        const ax = B[i][0] - A[i][0], ay = B[i][1] - A[i][1], az = B[i][2] - A[i][2];
        const lx = A[i1][0] - A[i0][0] + B[i1][0] - B[i0][0], ly = A[i1][1] - A[i0][1] + B[i1][1] - B[i0][1], lz = A[i1][2] - A[i0][2] + B[i1][2] - B[i0][2];
        let nx = ay * lz - az * ly, ny = az * lx - ax * lz, nz = ax * ly - ay * lx;
        const r = ref(i), l = Math.hypot(nx, ny, nz) || 1, sg = nx * r[0] + ny * r[1] + nz * r[2] < 0 ? -1 : 1;
        nx *= sg / l; ny *= sg / l; nz *= sg / l;
        vert(A[i][0], A[i][1], A[i][2], nx, ny, nz, mat); vert(B[i][0], B[i][1], B[i][2], nx, ny, nz, mat);
      }
      for (let i = 0; i < n - 1; i++) { const a = base + i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    };

    // обод: кромка закраины, полка, скос внутрь, бочка
    lathe([[Rf, zf - 14], [Rf, zf - 2.6]], M_SILVER, 144);
    lathe([[Rf, zf - 2.6], [Rf - 0.9, zf - 0.8], [Rf - 2.6, zf]], M_SILVER, 144);
    lathe([[Rf - 2.6, zf], [Rr - 2, zf]], M_LIP, 144);
    lathe([[Rr - 2, zf], [Rr - 7, zf - 3.5], [Rr - 11, zf - 13]], M_SILVER);
    lathe([[Rr - 11, zf - 13], [Rr - 14, zf - 60], [Rr - 16, -J / 2 - 4]], M_PAINT);
    lathe([[Rr - 16, -J / 2 + 2], [0, -J / 2 + 2]], M_BLACK);
    // ступица: колпачок, лицо с болтами, фаска, стенка
    lathe([[0, zh + 7], [21, zh + 7]], M_CAP, 48, true);
    lathe([[21, zh + 7], [25, zh + 5.5], [27, zh + 1]], M_SILVER, 48, true);
    lathe([[27, zh + 1], [rh - 5, zh + 1]], M_HUB, 72, true);
    lathe([[rh - 5, zh + 1], [rh, zh - 3], [rh + 1, zh - 30]], M_PAINT, 72, true);
    // тормозной диск и его шляпа
    lathe([[rh * 0.9, zd + 14], [0.36 * Rr, zd + 12], [0.4 * Rr, zd]], M_BLACK, 48, true);
    lathe([[0.4 * Rr, zd], [0.76 * Rr, zd]], M_BRAKE, 72, true);
    lathe([[0.76 * Rr, zd], [0.76 * Rr, zd - 22]], M_BRAKE, 72, true);

    // спицы
    const Rs = Rr - 9, zs = zf - 11;
    const zAt = (r) => { const u = clamp((r - rh * 0.85) / (Rs - rh * 0.85), 0, 1); return zh + (zs - zh) * Math.pow(u, 1.5) - (r < rh ? 0.6 : 0); };
    const STEPS = 14;
    for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) {
      const ph = Math.PI / 2 + (i * TAU) / 5;
      const a0 = ph + sd * 0.2, a1 = ph + sd * 0.125;
      const p0 = [0.7 * rh * Math.cos(a0), 0.7 * rh * Math.sin(a0)], p1 = [(Rs + 4) * Math.cos(a1), (Rs + 4) * Math.sin(a1)];
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dl = Math.hypot(dx, dy), px = -dy / dl, py = dx / dl;
      const L = [[], [], [], [], [], []];
      for (let k = 0; k <= STEPS; k++) {
        const t = k / STEPS, cx = p0[0] + dx * t, cy = p0[1] + dy * t;
        const w = lerp(0.17, 0.1, t) * Rr, bv = w * 0.2, dep = lerp(40, 22, t), z = zAt(Math.hypot(cx, cy));
        const at = (off, zz) => [cx + px * off, cy + py * off, zz];
        L[0].push(at(-w / 2, z - dep)); L[1].push(at(-w / 2, z - bv * 0.9)); L[2].push(at(-w / 2 + bv, z));
        L[3].push(at(w / 2 - bv, z)); L[4].push(at(w / 2, z - bv * 0.9)); L[5].push(at(w / 2, z - dep));
      }
      strip(L[0], L[1], M_PAINT, () => [-px, -py, 0]);
      strip(L[1], L[2], M_SILVER, () => [-px, -py, 1]);
      strip(L[2], L[3], M_SILVER, () => [0, 0, 1]);
      strip(L[3], L[4], M_SILVER, () => [px, py, 1]);
      strip(L[4], L[5], M_PAINT, () => [px, py, 0]);
    }
    // суппорт: дуга слева-снизу
    const c0 = Math.PI * 1.06, c1 = Math.PI * 1.36, ri = 0.48 * Rr, ro = 0.84 * Rr, zb = zd - 8, zt = Math.min(zd + 30, zh - 4);
    const arc = (r, z) => Array.from({ length: 13 }, (_, k) => { const a = lerp(c0, c1, k / 12); return [r * Math.cos(a), r * Math.sin(a), z]; });
    strip(arc(ri, zt), arc(ro, zt), M_CALIPER, () => [0, 0, 1]);
    strip(arc(ro, zb), arc(ro, zt), M_CALIPER, (k) => { const a = lerp(c0, c1, k / 12); return [Math.cos(a), Math.sin(a), 0]; });
    strip(arc(ri, zb), arc(ri, zt), M_CALIPER, (k) => { const a = lerp(c0, c1, k / 12); return [-Math.cos(a), -Math.sin(a), 0]; });
    for (const [a, sg] of [[c0, -1], [c1, 1]]) {
      const cs = Math.cos(a), sn = Math.sin(a);
      strip([[ri * cs, ri * sn, zb], [ri * cs, ri * sn, zt]], [[ro * cs, ro * sn, zb], [ro * cs, ro * sn, zt]], M_CALIPER, () => [-sn * sg, cs * sg, 0]);
    }
    return { v: new Float32Array(V), idx: new Uint16Array(I) };
  }

  /* ---------- шейдеры ---------- */
  const VS = `
attribute vec3 aPos; attribute vec3 aNrm; attribute vec4 aA; attribute vec2 aB;
uniform mat4 uVP; uniform mat4 uM;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec4 vA; varying vec2 vB;
void main(){ vec4 w = uM * vec4(aPos, 1.0); vW = w.xyz; vN = mat3(uM) * aNrm; vL = aPos; vA = aA; vB = aB; gl_Position = uVP * w; }`;
  const LIB = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec3 uCam; uniform float uLight;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec4 vA; varying vec2 vB;
const vec3 L1 = vec3(-0.44, 0.72, 0.54);   // основной свет: слева-сверху-спереди
const vec3 L2 = vec3(0.70, 0.22, 0.68);    // заполняющий справа
const vec3 L3 = vec3(0.50, 0.62, -0.60);   // контровой сзади-справа
const vec3 C1 = vec3(2.3, 2.24, 2.14); const vec3 C2 = vec3(0.32, 0.36, 0.42); const vec3 C3 = vec3(1.5, 1.6, 1.75);
float box(vec3 d, vec3 L, float a, float b){
  float z = dot(d, L); if (z <= 0.02) return 0.0;
  vec3 U = normalize(cross(vec3(0.0, 1.0, 0.0), L)); vec3 V = cross(L, U);
  vec2 p = vec2(dot(d, U), dot(d, V)) / z;
  return smoothstep(a, a * 0.55, abs(p.x)) * smoothstep(b, b * 0.55, abs(p.y));
}
// студия для отражений: тёмный зал, светлая полоса горизонта, три софтбокса
vec3 env(vec3 d){
  float y = d.y;
  vec3 c = vec3(0.02, 0.023, 0.027) + vec3(0.07, 0.075, 0.085) * smoothstep(0.0, 1.0, y);
  c += vec3(0.95, 0.97, 1.0) * (y > 0.0 ? exp(-y * 4.2) : 0.5 * exp(y * 3.0));        // светлая стена у горизонта и блик пола
  c += vec3(5.0, 4.9, 4.7) * box(d, L1, 0.7, 0.42);
  c += vec3(1.6, 1.7, 1.9) * box(d, L2, 0.22, 0.8);
  c += vec3(3.2, 3.3, 3.5) * box(d, L3, 0.8, 0.3);
  return c;
}
vec3 spec(vec3 N, vec3 V, vec3 L, vec3 F0, float rough){
  vec3 H = normalize(V + L);
  float nh = max(dot(N, H), 0.0), nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 0.001), vh = max(dot(V, H), 0.0);
  float a = rough * rough, a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0;
  float D = a2 / (3.14159 * d * d), k = a * 0.5;
  float G = 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  return D * G * (F0 + (1.0 - F0) * pow(1.0 - vh, 5.0)) * nl;
}
vec3 lit(vec3 N, vec3 V, vec3 alb, vec3 F0, float rough){
  vec3 amb = mix(vec3(0.06, 0.06, 0.065), vec3(0.26, 0.28, 0.31), N.y * 0.5 + 0.5);
  vec3 c = alb * (amb + C1 * max(dot(N, L1), 0.0) + C2 * max(dot(N, L2), 0.0) + C3 * max(dot(N, L3), 0.0));
  c += C1 * spec(N, V, L1, F0, rough) + C2 * spec(N, V, L2, F0, rough) + C3 * spec(N, V, L3, F0, rough);
  return c * uLight;
}
vec3 bump(vec3 N, float h, float k){
  vec3 dpx = dFdx(vW), dpy = dFdy(vW); float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx); float det = dot(dpx, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  return normalize(abs(det) * N - k * g);
}
vec4 finish(vec3 c, vec3 N, vec3 V){
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  return vec4(c, 1.0);
}`;
  const FS_TIRE = LIB + `
uniform sampler2D uTex;
float tri(float x){ return abs(fract(x) - 0.5) * 2.0; }
void main(){
  vec3 V = normalize(uCam - vW); vec3 N = normalize(vN);
  vec3 alb = vec3(0.016, 0.017, 0.019); float rough = 0.5; float ao = 1.0;
  if (vA.w < 0.5) {                          // протектор: грани канавок — по производным, ламели — рисунком
    vec3 fn = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(fn, N) < 0.0) fn = -fn;
    N = normalize(mix(N, fn, 0.9));
    ao = 1.0 - 0.78 * smoothstep(0.0, 0.9, vA.z);
    float f = fract(vB.x), x = abs(vB.y), w = fwidth(vB.x), fade = 1.0 - smoothstep(0.03, 0.09, w);
    float z = f + 0.022 * (tri(x * 22.0) - 0.5);
    float s = 0.0, lw = 0.012 + w;
    if (x > 0.25 && x < 0.6) s = max(max(smoothstep(lw, 0.0, abs(z - 0.4)), smoothstep(lw, 0.0, abs(z - 0.6))), smoothstep(lw, 0.0, abs(z - 0.8)));
    else if (x > 0.7 && x < 1.06) s = max(max(smoothstep(lw, 0.0, abs(z - 0.85)), smoothstep(lw, 0.0, abs(z - 0.12))), smoothstep(lw, 0.0, abs(z - 0.33)));
    else if (x < 0.13) s = max(smoothstep(lw, 0.0, abs(fract(z + x * 1.2) - 0.25)), smoothstep(lw, 0.0, abs(fract(z + x * 1.2) - 0.75)));
    ao *= 1.0 - 0.6 * s * fade * (1.0 - step(0.05, vA.z));
    rough = 0.6;
  } else {                                   // боковина: рельеф из текстуры (надписи, кольца, насечка)
    vec2 uv = vec2(fract(0.75 - vA.x / 6.2831853), 1.0 - vA.y);
    float h = vA.w < 1.5 ? texture2D(uTex, uv).r : 0.0;
    N = bump(N, h, 2.2);
    alb *= 1.0 + 1.3 * h;
    rough = mix(0.42, 0.36, h);
    ao = 0.82 + 0.18 * smoothstep(0.0, 0.12, vA.y);
  }
  vec3 c = lit(N, V, alb * ao, vec3(0.05), rough) * mix(0.55, 1.0, ao);
  c += vec3(0.05, 0.055, 0.06) * pow(1.0 - max(dot(N, V), 0.0), 3.0) * ao * uLight;
  gl_FragColor = finish(c, N, V);
}`;
  const FS_RIM = LIB + `
uniform sampler2D uCap; uniform vec3 uDim;   // радиус ступицы, передняя плоскость, радиус посадки
void main(){
  vec3 V = normalize(uCam - vW); vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
  float m = vA.x; float r = length(vL.xy);
  float depth = clamp((uDim.y - vL.z) / 150.0, 0.0, 1.0);
  float nv = max(dot(N, V), 0.0), fa = 1.0 - smoothstep(0.2, 0.7, fwidth(r));
  vec3 alb = vec3(0.0), F0 = vec3(0.82, 0.83, 0.85); float rough = 0.26, envK = 1.0, k = 1.0 - 0.3 * depth;
  if (m > 6.5) { envK = 0.94 + 0.06 * sin(r * 5.0) * fa; }                              // точёная полка: тонкие кольца от резца
  else if (m < 0.5) { }                                                                 // точёный металл спиц и кромок
  else if (m < 1.5) { alb = vec3(0.04, 0.044, 0.05); F0 = vec3(0.05); rough = 0.36; k = 1.0 - 0.75 * depth; }   // графитовая краска
  else if (m < 2.5) { F0 = vec3(0.42, 0.42, 0.44) * (0.92 + 0.08 * sin(r * 3.3) * fa); rough = 0.42; envK = 0.55; k = 0.62 - 0.4 * depth; } // тормозной диск
  else if (m < 3.5) { alb = vec3(0.05, 0.054, 0.06); F0 = vec3(0.04); rough = 0.5; k = 0.6; }                  // суппорт
  else if (m < 4.5) {                                                                   // колпачок со знаком «Ш»
    vec2 uv = vL.xy / 21.0 * 0.5 + 0.5; float t = texture2D(uCap, vec2(uv.x, 1.0 - uv.y)).a;
    alb = mix(vec3(0.025, 0.028, 0.032), vec3(0.88, 0.58, 0.02), t); F0 = vec3(0.05); rough = 0.3;
  }
  else if (m < 5.5) { F0 = vec3(0.0); k = 0.0; }
  else {                                                                                // лицо ступицы с пятью болтами
    alb = vec3(0.04, 0.044, 0.05); F0 = vec3(0.05); rough = 0.36;
    float pr = uDim.x * 0.62, hole = 1.0, nut = 0.0;
    for (int i = 0; i < 5; i++) {
      float a = 2.1991 + float(i) * 1.2566;
      float d = length(vL.xy - pr * vec2(cos(a), sin(a))), e = fwidth(d);
      hole = min(hole, smoothstep(uDim.x * 0.13 - e, uDim.x * 0.13 + e, d));
      nut = max(nut, 1.0 - smoothstep(uDim.x * 0.085 - e, uDim.x * 0.085 + e, d));
    }
    k = mix(0.12, 1.0, hole); if (nut > 0.5) { alb = vec3(0.0); F0 = vec3(0.7, 0.71, 0.73); rough = 0.3; k = 0.85; }
  }
  vec3 c = (lit(N, V, alb, F0, rough) + env(reflect(-V, N)) * (F0 + (1.0 - F0) * pow(1.0 - nv, 5.0)) * envK * uLight) * k;
  gl_FragColor = finish(c, N, V);
}`;
  const FS_SHADOW = `
precision highp float;
uniform vec3 uS;                             // радиус, ширина шины, сила
varying vec3 vL;
void main(){
  float R = uS.x, W = uS.y;
  float x = vL.x, z = vL.z;
  float contact = exp(-(x * x) / (0.10 * R * R) - (z * z) / (0.32 * W * W));
  float zz = z + 0.10 * R, sz = 0.5 * W + 0.22 * R;
  float soft = exp(-(x * x) / (0.75 * R * R) - (zz * zz) / (sz * sz));
  float a = clamp(0.85 * contact + 0.5 * soft, 0.0, 0.94) * uS.z;
  gl_FragColor = vec4(0.0, 0.0, 0.0, a);
}`;

  /* ---------- матрицы (столбцами) ---------- */
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };
  const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); };
  const lookAt = (e, c) => {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; const zl = Math.hypot(zx, zy, zz); zx /= zl; zy /= zl; zz /= zl;
    let xx = zz, xy = 0, xz = -zx; const xl = Math.hypot(xx, xz); xx /= xl; xz /= xl;             // up × z
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  };
  const wheelMatrix = (x, y, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, 0, 1]); };

  /* ---------- текстуры: рельеф боковины и колпачок ---------- */
  const SH = [[[0, 5], [13, 0], [13, 66], [0, 66]], [[24.5, 0], [37.5, 5], [37.5, 66], [24.5, 66]], [[49, 5], [62, 0], [62, 66], [49, 66]], [[0, 55], [62, 55], [62, 66], [0, 66]]];
  function drawSh(ctx, x, y, h) {                              // знак «Ш» — три канавки протектора (как в логотипе)
    const k = h / 66;
    for (const p of SH) { ctx.beginPath(); p.forEach(([px, py], i) => ctx[i ? "lineTo" : "moveTo"](x + (px - 31) * k, y + (py - 33) * k)); ctx.closePath(); ctx.fill(); }
  }
  function drawSidewall(cv, s, font) {
    const TW = 2048, TH = 256, ctx = cv.getContext("2d");
    const pr = profile(s), L = pr.sideLen, circ = TAU * pr.rMid;
    const sx = TW / circ, sy = TH / L;                         // пикселей на мм вдоль окружности и поперёк боковины
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, TW, TH);
    const yOf = (t) => (1 - t) * TH;
    ctx.filter = "blur(1.6px)";
    ctx.fillStyle = "#777";                                    // кольца: защита обода и границы поля надписей
    for (const [t, w] of [[0.19, 3.5], [0.28, 1.6], [0.8, 1.6], [0.9, 4]]) ctx.fillRect(0, yOf(t) - (w * sy) / 2, TW, Math.max(1.5, w * sy));
    const band = clamp(L * 0.4, 12, 62), em = band / 0.72;
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    const text = (str, u, flip, size, weight) => {
      for (const du of [-1, 0, 1]) {                           // повтор через шов текстуры
        ctx.setTransform(sx, 0, 0, sy, (u + du) * TW, yOf(0.535));
        if (flip) ctx.rotate(Math.PI);
        ctx.font = `${weight} ${size}px ${font}`;
        ctx.fillText(str, 0, size * 0.35);
      }
    };
    text(s.label, 0.5, false, em, 700);                        // размер — сверху
    // логотип снизу: знак «Ш» + «ИНТЕКА», читается прямо
    const lem = em * 0.82, cap = lem * 0.7; ctx.font = `700 ${lem}px ${font}`;
    const tw2 = ctx.measureText("ИНТЕКА").width, shW = (cap * 62) / 66, gap = lem * 0.09, total = shW + gap + tw2;
    for (const du of [0, 1]) {
      ctx.setTransform(sx, 0, 0, sy, du * TW, yOf(0.535)); ctx.rotate(Math.PI);
      drawSh(ctx, -total / 2 + shW / 2, 0, cap);
      ctx.textAlign = "left"; ctx.fillText("ИНТЕКА", -total / 2 + shW + gap, cap / 2); ctx.textAlign = "center";
    }
    ctx.filter = "none"; ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  function drawCap(cv) {
    const ctx = cv.getContext("2d"); ctx.clearRect(0, 0, 128, 128); ctx.fillStyle = "#fff"; drawSh(ctx, 64, 64, 58);
  }

  /* ---------- сцена ---------- */
  function create(canvas, opts = {}) {
    const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl || !gl.getExtension("OES_standard_derivatives")) return null;
    const font = opts.font || '"Golos Text", system-ui, sans-serif';
    let dead = false, lost = false, raf = 0, visible = true, dirty = true, last = 0;
    const reduced = !!opts.reducedMotion;
    let R = null;                                              // ресурсы GL

    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const program = (fs) => {
      const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      ["aPos", "aNrm", "aA", "aB"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
      return { p, u };
    };
    const mesh = () => ({ vb: gl.createBuffer(), ib: gl.createBuffer(), n: 0, cap: 0 });
    const upload = (m, v, idx, dynamic) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
      if (dynamic && m.cap === v.length) gl.bufferSubData(gl.ARRAY_BUFFER, 0, v); else { gl.bufferData(gl.ARRAY_BUFFER, v, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); m.cap = v.length; }
      if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); m.n = idx.length; }
    };
    const bind = (m) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      const B = STRIDE * 4;
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, B, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, B, 12);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, B, 24); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, B, 40);
    };
    const texture = (cv, mips) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mips ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    };

    function init() {
      R = { tire: program(FS_TIRE), rim: program(FS_RIM), shadow: program(FS_SHADOW), w: [0, 1].map(() => ({ tire: mesh(), rim: mesh(), tex: null, cv: document.createElement("canvas"), buf: null, label: "", key: "" })), quad: mesh() };
      for (const w of R.w) { w.cv.width = 2048; w.cv.height = 256; }
      const q = new Float32Array(4 * STRIDE);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z], i) => { q[i * STRIDE] = x; q[i * STRIDE + 2] = z; q[i * STRIDE + 4] = 1; });
      upload(R.quad, q, new Uint16Array([0, 1, 2, 2, 1, 3]));
      const cc = document.createElement("canvas"); cc.width = cc.height = 128; drawCap(cc); R.cap = texture(cc, false);
      for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    }

    /* состояние: цель и текущее значение каждого числа, плавный подход к цели */
    const NUM = ["W", "H", "Rr", "J", "ET"];
    const T = { mode: "compare", a: null, b: null, pads: { l: 0, r: 0, t: 0, b: 0 }, car: null, px: 0, py: 0, seam: 0 };
    const C = { a: null, b: null, xa: 0, xb: 0, yaw: 0, pitch: 0, fov: 0.36, x0: 0, x1: 1, top: 1, ghost: 0, px: 0, py: 0, light: 1, seam: 0 };
    let cam = null, W = 1, Hh = 1, seamPx = 0;

    function layoutTarget() {                                  // куда должны прийти колёса и камера в выбранном режиме
      const a = C.a, b = C.b, Ra = a.Rr + a.H, Rb = b.Rr + b.H, Rm = Math.max(Ra, Rb);
      if (T.mode === "overlay") {
        // «Наложение»: оба колеса на одной оси и одном полу, слева от шторки — штатное, справа — новое
        const yaw = -0.16, hw = Rm * Math.cos(yaw) + (Math.max(a.W, b.W) / 2) * Math.sin(-yaw);
        return { xa: 0, xb: 0, yaw, pitch: 0.07, fov: 0.3, x0: -hw, x1: hw, top: 2 * Rm, ghost: 1, tilt: 0 };
      }
      if (T.mode === "car") {
        const c = T.car, k = c.k;
        return { xa: (-c.wb / 2) * k, xb: (c.wb / 2) * k, yaw: 0, pitch: 0.0001, fov: 0.14, x0: -(c.wb / 2 + c.rear) * k, x1: (c.wb / 2 + c.front) * k, top: c.height * k, ghost: 0, tilt: 0 };
      }
      const yaw = -0.46, hwA = Ra * Math.cos(yaw) + (a.W / 2) * Math.sin(-yaw), hwB = Rb * Math.cos(yaw) + (b.W / 2) * Math.sin(-yaw), gap = 0.26 * Rm;
      return { xa: -(hwA + gap / 2), xb: hwB + gap / 2, yaw, pitch: 0.1, fov: 0.36, x0: -(2 * hwA + gap / 2), x1: 2 * hwB + gap / 2, top: 2 * Rm, ghost: 0, tilt: 1 };
    }
    const LAY = ["xa", "xb", "yaw", "pitch", "fov", "x0", "x1", "top", "ghost"];
    function step(dt) {                                        // true, пока что-то ещё движется
      const k = reduced ? 1 : 1 - Math.exp(-dt / 0.11);
      let moving = false;
      const go = (obj, key, to, eps) => { const d = to - obj[key]; if (Math.abs(d) > eps) { obj[key] += d * k; moving = true; } else obj[key] = to; };
      for (const w of ["a", "b"]) { if (!C[w]) C[w] = { ...T[w] }; for (const n of NUM) go(C[w], n, T[w][n], 0.05); C[w].label = T[w].label; }
      const L = layoutTarget();
      if (C.init !== 1) { for (const n of LAY) C[n] = L[n]; C.init = 1; }
      for (const n of LAY) go(C, n, L[n], n === "yaw" || n === "pitch" || n === "fov" || n === "ghost" ? 0.0015 : 0.15);
      const kp = reduced ? 1 : 1 - Math.exp(-dt / 0.16);
      { const d = T.seam - C.seam; if (Math.abs(d) > 0.002) { C.seam += d * (reduced ? 1 : 1 - Math.exp(-dt / 0.07)); moving = true; } else C.seam = T.seam; }
      for (const n of ["px", "py"]) { const to = reduced ? 0 : T[n] * L.tilt, d = to - C[n]; if (Math.abs(d) > 0.002) { C[n] += d * kp; moving = true; } else C[n] = to; }
      return moving && !reduced;
    }

    function camera() {
      const p = T.pads, aw = Math.max(40, W - p.l - p.r), ah = Math.max(40, Hh - p.t - p.b);
      const ex = C.x1 - C.x0, ey = C.top;
      const scale = Math.min(aw / ex, ah / ey);                // пикселей на мм в плоскости колёс
      const tanf = Math.tan(C.fov / 2), D = Hh / 2 / (scale * tanf);
      const pitch = C.pitch + C.py * -0.07;
      const cx = (C.x0 + C.x1) / 2 - (p.l - p.r) / 2 / scale;
      const cy = ey / 2 + ((p.t - p.b) / 2 / scale) + (ah - ey * scale) / 2 / scale;   // прижать к полу
      const eye = [cx, cy + D * Math.sin(pitch), D * Math.cos(pitch)];
      const view = lookAt(eye, [cx, cy, 0]);
      const proj = persp(C.fov, W / Hh, D * 0.3, D * 2.2);
      cam = { vp: mul(proj, view), eye, scale };
    }
    const project = (p) => {
      const m = cam.vp, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      return [(x / w * 0.5 + 0.5) * W, (1 - (y / w * 0.5 + 0.5)) * Hh];
    };

    function syncWheel(i, s) {
      const w = R.w[i], key = NUM.map((n) => s[n].toFixed(2)).join("|");
      if (key !== w.key) {
        const t = buildTire(s, w.buf); w.buf = t.v; upload(w.tire, t.v, w.tire.n ? null : t.idx, true);
        const r = buildRim(s); upload(w.rim, r.v, r.idx, false);
        w.key = key;
      }
      const tgt = i ? T.b : T.a, lk = tgt.label + "|" + Math.round(tgt.H) + "|" + Math.round(tgt.Rr);
      if (lk !== w.label) {
        drawSidewall(w.cv, tgt, font);
        if (w.tex) gl.deleteTexture(w.tex);
        w.tex = texture(w.cv, true); w.label = lk;
      }
    }
    function drawWheel(i, s, x, yaw) {
      const w = R.w[i], M = wheelMatrix(x, s.Rr + s.H, yaw), d = rimDims(s);
      const bindProgram = (P) => { gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, cam.vp); gl.uniformMatrix4fv(P.u.uM, false, M); gl.uniform3fv(P.u.uCam, cam.eye); gl.uniform1f(P.u.uLight, C.light); };
      const both = () => {
        bindProgram(R.tire); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, w.tex); gl.uniform1i(R.tire.u.uTex, 0);
        bind(w.tire); gl.drawElements(gl.TRIANGLES, w.tire.n, gl.UNSIGNED_SHORT, 0);
        bindProgram(R.rim); gl.bindTexture(gl.TEXTURE_2D, R.cap); gl.uniform1i(R.rim.u.uCap, 0); gl.uniform3f(R.rim.u.uDim, d.rh, d.zf, s.Rr);
        bind(w.rim); gl.drawElements(gl.TRIANGLES, w.rim.n, gl.UNSIGNED_SHORT, 0);
      };
      both();
    }
    function drawShadow(s, x, yaw, k) {
      const Rw = s.Rr + s.H, sx = Rw * 1.9, sz = s.W * 1.2 + Rw * 0.9, c = Math.cos(yaw), sn = Math.sin(yaw);
      const M = new Float32Array([c * sx, 0, -sn * sx, 0, 0, 1, 0, 0, sn * sz, 0, c * sz, 0, x, 0.5, 0, 1]);
      const P = R.shadow; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, cam.vp); gl.uniformMatrix4fv(P.u.uM, false, M);
      gl.uniform3f(P.u.uS, Rw / sx, s.W / sz, k);
      bind(R.quad); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    }

    const stats = { frames: 0, ms: 0, max: 0 };
    function frame(now) {
      raf = 0;
      if (dead || lost || !T.a) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
      const t0 = performance.now();
      const moving = step(dt);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, Math.round(W * dpr)), ch = Math.max(1, Math.round(Hh * dpr));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      gl.viewport(0, 0, cw, ch);
      camera();
      syncWheel(0, C.a); syncWheel(1, C.b);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const yaw = C.yaw + C.px * 0.24;
      const split = C.ghost > 0.5, Rm = Math.max(C.a.Rr + C.a.H, C.b.Rr + C.b.H);
      seamPx = project([C.seam * 0.8 * Rm, 0, 0])[0];
      const sx = Math.round(clamp(seamPx, 0, W) * dpr);
      const half = (i) => { if (split) gl.scissor(i ? sx : 0, 0, i ? Math.max(0, cw - sx) : sx, ch); };
      if (split) gl.enable(gl.SCISSOR_TEST);
      gl.enable(gl.BLEND); gl.depthMask(false);
      half(0); drawShadow(C.a, C.xa, yaw, 1); half(1); drawShadow(C.b, C.xb, yaw, 1);
      gl.depthMask(true); gl.disable(gl.BLEND);
      half(0); drawWheel(0, C.a, C.xa, yaw);
      half(1); drawWheel(1, C.b, C.xb, yaw);
      if (split) gl.disable(gl.SCISSOR_TEST);
      const ms = performance.now() - t0; stats.frames++; stats.ms = ms; stats.max = Math.max(stats.max, ms);
      dirty = false;
      if (opts.onFrame) opts.onFrame(api);
      if (moving) request(); else last = 0;
    }
    function request() { if (!raf && !dead && visible && !document.hidden) raf = requestAnimationFrame(frame); }
    function invalidate() { dirty = true; request(); }

    const ro = new ResizeObserver(() => { const r = canvas.getBoundingClientRect(); if (r.width && r.height) { W = r.width; Hh = r.height; invalidate(); } });
    ro.observe(canvas);
    const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible && dirty) request(); });
    io.observe(canvas);
    const onVis = () => { if (!document.hidden && dirty) request(); };
    document.addEventListener("visibilitychange", onVis);
    const onLost = (e) => { e.preventDefault(); lost = true; };
    const onBack = () => { lost = false; init(); invalidate(); };
    canvas.addEventListener("webglcontextlost", onLost); canvas.addEventListener("webglcontextrestored", onBack);

    const api = {
      set(st) { Object.assign(T, st); invalidate(); },
      pointer(nx, ny) {
        if (T.mode === "overlay" && cam) { const Rm = Math.max(C.a.Rr + C.a.H, C.b.Rr + C.b.H); T.seam = clamp(((nx * 0.5 + 0.5) * W - project([0, 0, 0])[0]) / cam.scale / (0.8 * Rm), -1, 1); return invalidate(); }
        if (reduced) return; T.px = clamp(nx, -1, 1); T.py = clamp(ny, -1, 1); invalidate();
      },
      seam(v) { T.seam = clamp(v, -1, 1); invalidate(); },
      project,
      view() { return { a: C.a, b: C.b, xa: C.xa, xb: C.xb, yaw: C.yaw + C.px * 0.24, scale: cam ? cam.scale : 1, ghost: C.ghost, seamPx, seam: T.seam, w: W, h: Hh }; },
      refreshText() { if (R) for (const w of R.w) w.label = ""; invalidate(); },
      stats,
      destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", onVis); canvas.removeEventListener("webglcontextlost", onLost); canvas.removeEventListener("webglcontextrestored", onBack); },
    };
    const tI = performance.now(); try { init(); stats.init = performance.now() - tI; } catch (e) { console.warn("WheelGL: " + e.message); return null; }
    const r0 = canvas.getBoundingClientRect(); W = r0.width || 1; Hh = r0.height || 1;
    return api;
  }

  return { create, profile, rimDims };
})();
