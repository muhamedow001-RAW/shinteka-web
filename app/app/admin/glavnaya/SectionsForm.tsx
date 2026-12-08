"use client";
import { useState, useTransition } from "react";
import { SCHEDULE, TILES, TILE_IDS, tilesFor, type SectionsCfg, type TileId } from "@/lib/sections";
import SaveBar from "../_shell/SaveBar";
import { useSavedSnapshot } from "../_shell/toast";
import { useLeaveGuard } from "../_shell/unsaved";
import { saveSectionsCfg } from "./actions";

/** Версия сайта и ряд разделов под шапкой (только для версии 2): расписание по сезонам или свой порядок */
export default function SectionsForm({ initial, period }: { initial: SectionsCfg; period: string }) {
  const [cfg, setCfg] = useState<SectionsCfg>(initial);
  const [pending, start] = useTransition();
  const { dirty, commit } = useSavedSnapshot(cfg);
  useLeaveGuard(dirty);
  const set = (patch: Partial<SectionsCfg>) => setCfg((c) => ({ ...c, ...patch }));
  const move = (i: number, d: -1 | 1) =>
    setCfg((c) => {
      const o = [...c.order];
      const j = i + d;
      if (j < 0 || j >= o.length) return c;
      [o[i], o[j]] = [o[j], o[i]];
      return { ...c, order: o };
    });
  const toggleHidden = (id: TileId) => set({ hidden: cfg.hidden.includes(id) ? cfg.hidden.filter((x) => x !== id) : [...cfg.hidden, id] });
  const now = tilesFor({ ...cfg, version: 2 }, new Date()).map((t) => t.label);

  return (
    <section className="panel stack" style={{ marginBottom: 16 }} aria-label="Версия сайта и разделы">
      <h2 style={{ margin: 0 }}>Версия сайта</h2>
      <div className="adm-versions-pick">
        <label className={`adm-vpick${cfg.version === 1 ? " on" : ""}`}>
          <input type="radio" name="sv" checked={cfg.version === 1} onChange={() => set({ version: 1 })} />
          <b>Версия 1</b><span className="small muted">как было: кнопка «Адреса шиномонтажа», плитки про монтаж и точки</span>
        </label>
        <label className={`adm-vpick${cfg.version === 2 ? " on" : ""}`}>
          <input type="radio" name="sv" checked={cfg.version === 2} onChange={() => set({ version: 2 })} />
          <b>Версия 2</b><span className="small muted">продаём шины: товарные разделы по сезону, «Как купить», получение и оплата одним блоком</span>
        </label>
      </div>

      <h3 style={{ margin: "8px 0 0" }}>Разделы под шапкой (версия 2)</h3>
      <div className="row small" style={{ gap: 16, flexWrap: "wrap" }}>
        <label className="row" style={{ gap: 6 }}><input type="radio" name="sm" checked={cfg.mode === "auto"} onChange={() => set({ mode: "auto" })} /> Авто — по расписанию сезонов</label>
        <label className="row" style={{ gap: 6 }}><input type="radio" name="sm" checked={cfg.mode === "manual"} onChange={() => set({ mode: "manual" })} /> Вручную — свой порядок</label>
      </div>

      {cfg.mode === "auto" ? (
        <details className="adm-schedule">
          <summary className="small">Расписание: сейчас «{period}» — <b>{now.join(" · ")}</b></summary>
          <table className="t small">
            <tbody>
              {SCHEDULE.map((p) => (
                <tr key={p.name}><th>{p.name}</th><td>{p.order.map((id) => TILES[id].label).join(" · ")}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="small muted">Сезон меняется 1-го числа по московскому времени. Скрытые плитки и «Распродажа» без ссылки не показываются.</p>
        </details>
      ) : (
        <ol className="adm-tiles">
          {cfg.order.map((id, i) => (
            <li key={id} className={cfg.hidden.includes(id) ? "off" : undefined}>
              <span className="hb-n">{i + 1}</span>
              <b>{TILES[id].label}</b>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Выше: ${TILES[id].label}`}>↑</button>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => move(i, 1)} disabled={i === cfg.order.length - 1} aria-label={`Ниже: ${TILES[id].label}`}>↓</button>
            </li>
          ))}
        </ol>
      )}

      <div className="row small" style={{ gap: 14, flexWrap: "wrap" }}>
        <span className="muted">Показывать:</span>
        {TILE_IDS.filter((id) => id !== "sale").map((id) => (
          <label key={id} className="row" style={{ gap: 4 }}><input type="checkbox" checked={!cfg.hidden.includes(id)} onChange={() => toggleHidden(id)} /> {TILES[id].label}</label>
        ))}
      </div>
      <div className="adm-form">
        <label className="field row small" style={{ gap: 6, alignSelf: "center" }}><input type="checkbox" checked={cfg.saleOn} onChange={(e) => set({ saleOn: e.target.checked })} /> Показывать «Распродажу»</label>
        <label className="field">Куда ведёт «Распродажа»<input value={cfg.saleHref} onChange={(e) => set({ saleHref: e.target.value })} placeholder="/shiny/zimnie/ или https://…" maxLength={300} /><span className="small muted">Скидок в выгрузке Tires Sync пока нет — укажите подборку, когда будет распродажа</span></label>
      </div>
      <SaveBar dirty={dirty} pending={pending} label="Сохранить версию и разделы" onSave={() => start(() => commit(() => saveSectionsCfg(cfg)))} />
    </section>
  );
}
