"use client";

/** Кнопка «Сохранить» формы: при несохранённых правках прилипает к низу экрана и подсвечивается */
export default function SaveBar({ dirty, pending, label = "Сохранить", onSave, children }: { dirty: boolean; pending: boolean; label?: string; /** редакторы без <form>: сохранение по клику */ onSave?: () => void; children?: React.ReactNode }) {
  return (
    <div className={`adm-savebar${dirty ? " is-dirty" : ""}`}>
      <button type={onSave ? "button" : "submit"} onClick={onSave} className="btn btn-primary" disabled={pending} aria-describedby="adm-dirty-note">
        {pending ? "Сохраняем…" : label}
      </button>
      <span id="adm-dirty-note" className="small" aria-live="polite">
        {dirty ? "Есть несохранённые изменения" : "Изменений нет"}
      </span>
      {children}
    </div>
  );
}
