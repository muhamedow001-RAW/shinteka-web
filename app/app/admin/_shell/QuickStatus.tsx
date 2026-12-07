"use client";

import { useState, useTransition } from "react";
import { setCallbackStatus, setLeadStatus, setOrderStatus, type AdminState } from "../actions";
import type { Order } from "@/lib/types";
import { useToast } from "./toast";

const ACTION: Record<"order" | "call" | "lead", (id: string, s: string) => Promise<AdminState>> = {
  order: (id, s) => setOrderStatus(id, s as Order["status"]),
  call: setCallbackStatus,
  lead: setLeadStatus,
};

/** Статус в списке: кнопки частых шагов в один клик + полный список; результат — всплывающим статусом */
export default function QuickStatus({ kind, id, value, options, quick = [] }: { kind: "order" | "call" | "lead"; id: string; value: string; options: Record<string, string>; quick?: { to: string; label: string }[] }) {
  const [cur, setCur] = useState(value);
  const [pending, start] = useTransition();
  const toast = useToast();
  const go = (to: string) => {
    const prev = cur;
    setCur(to);
    start(async () => {
      try {
        const r = await ACTION[kind](id, to);
        toast(r.message, r.ok ? "ok" : "error");
        if (!r.ok) setCur(prev);
      } catch {
        setCur(prev);
        toast("Не удалось сохранить статус — проверьте связь и попробуйте ещё раз", "error");
      }
    });
  };
  const buttons = quick.filter((q) => q.to !== cur);
  return (
    <div className="adm-qs">
      <select aria-label="Статус" value={cur} disabled={pending} onChange={(e) => go(e.target.value)} className={`adm-select st-${cur}`}>
        {Object.entries(options).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </select>
      {buttons.length > 0 && (
        <div className="adm-qs-btns">
          {buttons.map((q) => (
            <button key={q.to} type="button" className="btn btn-sm btn-secondary" disabled={pending} onClick={() => go(q.to)}>
              {q.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
