"use client";
import { useTransition } from "react";
import { markOrderCalled } from "../actions";

/** Отметка «менеджер позвонил клиенту» — видно, сообщили клиенту о готовности или нет */
export default function CalledButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" className="btn btn-sm btn-quiet" style={{ marginTop: 6 }} disabled={pending} onClick={() => start(() => markOrderCalled(id))}>Позвонили</button>;
}
