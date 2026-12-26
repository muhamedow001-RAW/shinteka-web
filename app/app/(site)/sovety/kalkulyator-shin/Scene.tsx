"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { bulge, geometry, rimShift, seat, sizeName, type Comparison, type Rim, type Size } from "@/lib/tirecalc";
import { drawCar, flatStage, marksSvg, sceneState, seatSvg, type CarType, type SceneData, type Tab } from "./scene-draw";
import type { ProfileRow, Spec, Stage } from "./wheel3d";
import s from "./calc.module.css";

export type { Tab };

const n1 = (x: number) => x.toLocaleString("ru-RU", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const nd = (x: number) => x.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const signed = (x: number) => (Math.abs(x) < 0.05 ? "0" : (x > 0 ? "+" : "−") + n1(Math.abs(x)));

const TABS: [Tab, string][] = [["compare", "Сравнение"], ["overlay", "Наложение"], ["car", "На авто"], ["seat", "Посадка и ET"]];
const SEAT = { ok: "посадка ровная", narrow: "диск узковат", wide: "диск широковат" };

const MOBILE = "(max-width: 860px)";
const watchMobile = (cb: () => void) => {
  const m = window.matchMedia(MOBILE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
export const useMobile = () => useSyncExternalStore(watchMobile, () => window.matchMedia(MOBILE).matches, () => false);

/** Сцена: два колеса в реальных миллиметрах (WebGL, без него — плоская схема), вкладки, подписи и кнопки размеров */
export function Scene({ tab, setTab, sa, sb, c, rimsOn, ra, rb, onEdit }: {
  tab: Tab; setTab: (t: Tab) => void; sa: Size; sb: Size; c: Comparison; rimsOn: boolean; ra: Rim; rb: Rim; onEdit: (w: "a" | "b") => void;
}) {
  const mobile = useMobile();
  const [car, setCar] = useState<CarType>("sedan");
  const [flat, setFlat] = useState(false);
  const vp = useRef<HTMLDivElement>(null);
  const gl = useRef<HTMLCanvasElement>(null);
  const flatEl = useRef<SVGSVGElement>(null);
  const marks = useRef<SVGSVGElement>(null);
  const carEl = useRef<SVGSVGElement>(null);
  const seatEl = useRef<SVGSVGElement>(null);
  const tabsEl = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const profile = useRef<((w: Spec) => { rows: ProfileRow[] }) | null>(null);
  const data = useRef<SceneData | null>(null);

  const paint = () => {
    const d = data.current;
    if (!d) return;
    if (d.tab === "seat") {
      if (!seatEl.current || !vp.current || !profile.current) return;
      const { width, height } = vp.current.getBoundingClientRect();
      seatEl.current.setAttribute("viewBox", `0 0 ${width} ${height}`);
      seatEl.current.innerHTML = seatSvg(d, width, height, profile.current);
    }
    stage.current?.set(sceneState(d));
  };

  useEffect(() => {
    data.current = { tab, car, sa, sb, ra, rb, mobile };
    paint();
  }, [tab, car, sa, sb, ra, rb, mobile]);

  // колёса грузятся отдельным файлом после первой отрисовки и шрифта (надписи на боковине)
  useEffect(() => {
    let dead = false;
    const onFrame = (st: Stage) => {
      const d = data.current;
      if (!d || d.tab === "seat" || !marks.current) return;
      if (d.tab === "car" && carEl.current) drawCar(carEl.current, st, d.car);
      marks.current.innerHTML = marksSvg(st, d);
    };
    const start = async () => {
      const [lib] = await Promise.all([
        import("./wheel3d").catch(() => null),
        document.fonts?.load('700 40px "Golos Text"', "Ш205").catch(() => null),
      ]);
      if (dead || !gl.current || !flatEl.current) return;
      profile.current = lib?.WheelGL.profile ?? null;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      stage.current = lib?.WheelGL.create(gl.current, { reducedMotion, onFrame }) ?? null;
      if (!stage.current) { setFlat(true); stage.current = flatStage(flatEl.current, onFrame); }
      paint();
    };
    void start();
    const ro = new ResizeObserver(() => { if (data.current?.tab === "seat") paint(); });
    if (vp.current) ro.observe(vp.current);
    return () => { dead = true; ro.disconnect(); stage.current?.destroy(); stage.current = null; };
  }, []);

  const tabs = TABS.filter(([t]) => t !== "seat" || rimsOn);
  const goTab = (t: Tab) => { setTab(t); requestAnimationFrame(() => tabsEl.current?.querySelector<HTMLElement>(`#tab-${t}`)?.focus()); };
  const onTabKey = (e: React.KeyboardEvent) => {
    const i = tabs.findIndex(([t]) => t === tab);
    const n = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    goTab(tabs[n][0]);
  };
  const onMove = (e: React.PointerEvent) => {
    const r = vp.current!.getBoundingClientRect();
    stage.current?.pointer(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const st = stage.current;
    if (tab !== "overlay" || !st?.seam || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    st.seam((st.view().seam ?? 0) + (e.key === "ArrowRight" ? 0.1 : -0.1));
  };

  const rs = rimShift(ra, rb);
  const seatOn = tab === "seat";
  const badge = seatOn ? (Math.abs(rs.outward) < 0.05 ? "Край диска на месте" : `Диск ${rs.outward > 0 ? "ближе к крылу" : "дальше от крыла"} на ${n1(Math.abs(rs.outward))} мм`)
    : tab === "car" ? "" : `${signed(c.diffPct)} % по диаметру`;
  const note = seatOn ? `Диски ${nd(ra.j)}J ET${ra.et} и ${nd(rb.j)}J ET${rb.et}. Выступ шины над полкой диска: ${n1(bulge(sa, ra))} и ${n1(bulge(sb, rb))} мм на сторону; ${SEAT[seat(sb, rb)]}. Формы условные, масштаб общий.`
    : tab === "car" ? "Сзади штатное колесо, спереди новое. Силуэт условный: арки вашей машины могут быть теснее."
    : tab === "overlay" ? (flat ? "Оба колеса в одном масштабе." : "Слева от шторки штатное колесо, справа новое, оба стоят на одном полу. Двигайте шторку пальцем, мышью или стрелками.")
    : "Оба колеса в одном масштабе. Проведите по сцене, чтобы повернуть.";

  return (
    <div className={s.stage}>
      <div className={s.stageHead}>
        <div className={s.tabs} role="tablist" aria-label="Вид сцены" ref={tabsEl} onKeyDown={onTabKey}>
          {tabs.map(([t, l]) => <button key={t} type="button" role="tab" id={`tab-${t}`} aria-controls="calc-scene" aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => goTab(t)}>{l}</button>)}
        </div>
        {tab === "car" && (
          <div className={s.seg} role="group" aria-label="Тип кузова">
            <button type="button" aria-pressed={car === "sedan"} onClick={() => setCar("sedan")}>Седан</button>
            <button type="button" aria-pressed={car === "suv"} onClick={() => setCar("suv")}>Кроссовер</button>
          </div>
        )}
        {badge && <span className={`${s.stageBadge} num`}>{badge}</span>}
      </div>
      <div className={s.viewport} ref={vp} id="calc-scene" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={tab === "overlay" ? 0 : -1}
        onPointerMove={onMove} onPointerLeave={() => tab !== "overlay" && stage.current?.pointer(0, 0)} onKeyDown={onKey}>
        <svg ref={carEl} aria-hidden="true" style={{ display: tab === "car" ? undefined : "none" }} />
        <canvas ref={gl} aria-hidden="true" style={{ display: flat ? "none" : undefined, visibility: seatOn ? "hidden" : undefined }} />
        <svg ref={flatEl} aria-hidden="true" style={{ visibility: flat && !seatOn ? undefined : "hidden" }} />
        <svg ref={marks} className={s.marks} aria-hidden="true" style={{ display: seatOn ? "none" : undefined }} />
        <svg ref={seatEl} className={s.seatLayer} role="img" aria-label="Посадка шины на диск и вылет ET" style={{ display: seatOn ? undefined : "none" }} />
      </div>
      <p className="sr-only">{sizeName(sa)}: диаметр {n1(c.a.outer)} мм. {sizeName(sb)}: диаметр {n1(c.b.outer)} мм.</p>
      <div className={s.wheelsRow}>
        {([["a", sa], ["b", sb]] as const).map(([w, z]) => (
          <button key={w} type="button" className={s.wheelChip} id={`chip-${w}`} aria-controls="calc-config" onClick={() => onEdit(w)}>
            <i className={`${s.dot} ${w === "b" ? s.b : ""}`} />
            <span className={s.who}>{w === "a" ? "Штатное" : "Новое"}</span>
            <span className={s.sz}>{sizeName(z)}</span>
            <span className={s.od}>Ø {n1(geometry(z).outer)} мм</span>
            <span className={s.edit}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg></span>
            <span className="sr-only">Изменить размер</span>
          </button>
        ))}
      </div>
      <p className={s.stageNote}>{note}</p>
    </div>
  );
}
