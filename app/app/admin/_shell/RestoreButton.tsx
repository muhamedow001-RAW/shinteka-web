"use client";

import { useActionState } from "react";
import { restoreVersion, type AdminState } from "../actions";
import { useToastAction } from "./toast";

export default function RestoreButton({ file, id, label, disabled }: { file: string; id: string; label: string; disabled?: boolean }) {
  const [, act, pending] = useActionState<AdminState, FormData>(useToastAction(restoreVersion), { ok: false, message: "" });
  return (
    <form action={act} onSubmit={(e) => { if (!confirm(`Вернуть версию от ${label}? Текущая сохранится в версиях — откат можно отменить.`)) e.preventDefault(); }}>
      <input type="hidden" name="file" value={file} />
      <input type="hidden" name="id" value={id} />
      <button className="btn btn-quiet btn-sm" disabled={pending || disabled}>{pending ? "Возвращаем…" : "Откатить"}</button>
    </form>
  );
}
