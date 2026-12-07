"use client";
import { useTransition } from "react";
import { useToast } from "../_shell/toast";
import type { AdminState } from "../actions";

/** Кнопка серверного действия с результатом во всплывающем статусе */
export default function ActionButton({ run, label, busy, kind = "secondary", confirmText }: { run: () => Promise<AdminState>; label: string; busy: string; kind?: "primary" | "secondary" | "quiet"; confirmText?: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <button
      type="button"
      className={`btn btn-sm btn-${kind}`}
      disabled={pending}
      onClick={() => {
        if (confirmText && !confirm(confirmText)) return;
        start(async () => {
          try {
            const r = await run();
            toast(r.message, r.ok ? "ok" : "error");
          } catch {
            toast("Не удалось выполнить — проверьте связь и попробуйте ещё раз", "error");
          }
        });
      }}
    >
      {pending ? busy : label}
    </button>
  );
}
