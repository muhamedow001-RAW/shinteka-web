"use client";
import { useTransition } from "react";
import { LEAD_STATUS } from "@/lib/partners";
import { setLeadStatus } from "../actions";

export default function LeadStatus({ id, value }: { id: string; value: string }) {
  const [pending, start] = useTransition();
  return (
    <select aria-label="Статус заявки" defaultValue={value} disabled={pending} style={{ height: 36, borderRadius: 6, border: "1px solid var(--c-border)", padding: "0 8px" }}
      onChange={(e) => { const v = e.target.value; start(() => setLeadStatus(id, v)); }}>
      {Object.entries(LEAD_STATUS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </select>
  );
}
