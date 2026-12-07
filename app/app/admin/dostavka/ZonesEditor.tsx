"use client";
import SaveBar from "../_shell/SaveBar";
import { useSavedSnapshot } from "../_shell/toast";
import { useLeaveGuard } from "../_shell/unsaved";
import { useMemo, useState, useTransition } from "react";
import ZonesMap from "@/components/ZonesMap";
import type { Delivery, Zone } from "@/lib/delivery";
import { saveZones } from "./actions";

export default function ZonesEditor({ data, apiKey }: { data: Delivery; apiKey: string }) {
  const [zones, setZones] = useState<Zone[]>(data.zones);
  const [note, setNote] = useState(data.note);
  const [pending, start] = useTransition();
  const { dirty, commit } = useSavedSnapshot({ zones, note });
  useLeaveGuard(dirty);
  // карту не пересоздаём при вводе цены — только границы приходят из неё
  const mapData = useMemo(() => data, [data]);
  const set = (id: string, patch: Partial<Zone>) => setZones((zs) => zs.map((z) => (z.id === id ? { ...z, ...patch } : z)));
  return (
    <div className="stack">
      <div className="panel adm-form">
        {zones.map((z) => (
          <div key={z.id} className="field">
            <span className="row small"><i style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: z.color }} />{z.id.toUpperCase()}</span>
            <input value={z.name} onChange={(e) => set(z.id, { name: e.target.value })} aria-label={`Название ${z.id}`} maxLength={80} />
            <label className="row small">Цена, ₽ <input className="adm-num" inputMode="numeric" value={z.price} onChange={(e) => set(z.id, { price: Math.max(0, Math.round(Number(e.target.value.replace(/\D/g, "")) || 0)) })} aria-label={`Цена ${z.id}`} /></label>
          </div>
        ))}
        <label className="field full">Примечание под картой<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></label>
      </div>
      <p className="small muted">Границы: тяните белые точки на контуре зоны, чтобы сдвинуть; клик по контуру между точками — новая вершина; клик по вершине — удалить. Потом «Сохранить».</p>
      <ZonesMap data={mapData} apiKey={apiKey} height={560} editable onChange={(zs) => setZones((cur) => cur.map((z) => ({ ...z, poly: zs.find((x) => x.id === z.id)?.poly ?? z.poly })))} />
      <SaveBar dirty={dirty} pending={pending} label="Сохранить зоны" onSave={() => start(() => commit(() => saveZones({ zones: zones.map(({ id, name, price, poly }) => ({ id, name, price, poly })), note })))} />
    </div>
  );
}
