"use client";
import SaveBar from "../_shell/SaveBar";
import { useToastAction } from "../_shell/toast";
import { useUnsaved } from "../_shell/unsaved";
import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import YandexMap from "@/components/YandexMap";
import { savePoint, type AdminState } from "../actions";
import type { Point } from "@/lib/types";

export default function PointForm({ point, apiKey }: { point?: Point; apiKey: string }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(useToastAction(savePoint), { ok: false, message: "" });
  const form = useRef<HTMLFormElement>(null);
  const { dirty, reset, markDirty } = useUnsaved(form);
  useEffect(() => {
    if (state.ok) reset();
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const [lat, setLat] = useState(String(point?.lat ?? 59.9386));
  const [lng, setLng] = useState(String(point?.lng ?? 30.3141));
  const onPick = useCallback((a: number, b: number) => { setLat(a.toFixed(6)); setLng(b.toFixed(6)); markDirty(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const err = state.errors ?? {};
  const f = (name: keyof Point, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className={`field${err[name] ? " err" : ""}`}>
      <label htmlFor={`pf-${name}`}>{label}</label>
      <input id={`pf-${name}`} name={name} defaultValue={point?.[name] !== undefined ? String(point[name]) : ""} {...props} />
      {err[name] && <div className="msg">{err[name]}</div>}
    </div>
  );
  return (
    <form ref={form} action={action} className="adm-form">
      {point && <input type="hidden" name="id" value={point.id} />}
      {f("name", "Название", { required: true, maxLength: 60, placeholder: "Купчино" })}
      {f("slug", "Адрес страницы (латиница)", { required: true, pattern: "[a-z0-9-]{2,40}", placeholder: "kupchino" })}
      <div className="full">{f("address", "Адрес", { required: true, maxLength: 200 })}</div>
      {f("phone", "Телефон", { required: true, maxLength: 30 })}
      {f("hours", "Часы работы", { required: true, maxLength: 80, placeholder: "Ежедневно 9:00–20:00" })}
      {f("posts", "Постов шиномонтажа (записей в один час)", { type: "number", min: 1, max: 20, required: true })}
      <div className="field"><label><input type="checkbox" name="active" defaultChecked={point?.active ?? true} /> Показывать на сайте</label></div>
      <div className="full">
        <p className="small muted" style={{ marginBottom: 8 }}>Кликните по карте, чтобы поставить метку точки — координаты заполнятся сами.</p>
        <YandexMap apiKey={apiKey} points={[{ id: "pick", name: "Метка", address: "", lat: +lat || 59.94, lng: +lng || 30.31 }]} height={320} onPick={onPick} />
      </div>
      <div className={`field${err.lat ? " err" : ""}`}><label htmlFor="pf-lat">Широта</label><input id="pf-lat" name="lat" value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" required />{err.lat && <div className="msg">{err.lat}</div>}</div>
      <div className={`field${err.lng ? " err" : ""}`}><label htmlFor="pf-lng">Долгота</label><input id="pf-lng" name="lng" value={lng} onChange={(e) => setLng(e.target.value)} inputMode="decimal" required />{err.lng && <div className="msg">{err.lng}</div>}</div>
      <div className="full">{f("note", "Заметка для себя (на сайте не видна)", { maxLength: 200 })}</div>
      <div className="full">
        <SaveBar dirty={dirty} pending={pending} label={point ? "Сохранить точку" : "Добавить точку"} />
      </div>
    </form>
  );
}
