"use client";
import { useTransition } from "react";
import { setPointActive } from "../actions";
import { useToast } from "../_shell/toast";

export default function PointToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <button className="btn btn-quiet btn-sm" disabled={pending} onClick={() => start(async () => {
      await setPointActive(id, !active);
      toast(active ? "Точка скрыта с сайта" : "Точка снова на сайте");
    })}>
      {active ? "Скрыть" : "Показать"}
    </button>
  );
}
