"use client";
import { useTransition } from "react";
import { CALLBACK_STATUS } from "@/lib/callbacks";
import { setCallbackStatus } from "../actions";

export default function CallbackStatus({ id, value }: { id: string; value: string }) {
  const [pending, start] = useTransition();
  return (
    <select aria-label="Статус заявки" defaultValue={value} disabled={pending} style={{ height: 36, borderRadius: 6, border: "1px solid var(--c-border)", padding: "0 8px" }}
      onChange={(e) => { const v = e.target.value; start(() => setCallbackStatus(id, v)); }}>
      {Object.entries(CALLBACK_STATUS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </select>
  );
}
