"use client";
import { useTransition } from "react";
import { setPointActive } from "../actions";

export default function PointToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button className="btn btn-quiet btn-sm" disabled={pending} onClick={() => start(() => setPointActive(id, !active))}>
      {active ? "Скрыть" : "Показать"}
    </button>
  );
}
