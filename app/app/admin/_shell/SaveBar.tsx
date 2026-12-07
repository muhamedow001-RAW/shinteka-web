"use client";

/** Кнопка «Сохранить» формы: при несохранённых правках прилипает к низу экрана и подсвечивается */
export default function SaveBar({ dirty, pending, label = "Сохранить", children }: { dirty: boolean; pending: boolean; label?: string; children?: React.ReactNode }) {
  return (
    <div className={`adm-savebar${dirty ? " is-dirty" : ""}`}>
      <button className="btn btn-primary" disabled={pending} aria-describedby="adm-dirty-note">
        {pending ? "Сохраняем…" : label}
      </button>
      <span id="adm-dirty-note" className="small" aria-live="polite">
        {dirty ? "Есть несохранённые изменения" : "Изменений нет"}
      </span>
      {children}
    </div>
  );
}
