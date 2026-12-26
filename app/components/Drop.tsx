"use client";
import { useEffect, useRef } from "react";

/** Раскрывающийся список или форма. Закрывается выбором, нажатием мимо и клавишей Esc; без скриптов работает как обычный details */
export default function Drop({ className, label, children, open }: { className?: string; label: React.ReactNode; children: React.ReactNode; open?: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const away = (e: PointerEvent) => { if (el.open && !el.contains(e.target as Node)) el.open = false; };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && el.open) { el.open = false; el.querySelector("summary")?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, []);
  const close = () => { if (ref.current) ref.current.open = false; };
  return (
    <details ref={ref} className={className} open={open} onSubmit={close} onClick={(e) => { if ((e.target as Element).closest("a")) close(); }}>
      <summary>{label}</summary>
      <div className="drop-body">{children}</div>
    </details>
  );
}
