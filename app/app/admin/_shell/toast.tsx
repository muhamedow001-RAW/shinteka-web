"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type Kind = "ok" | "error" | "info";
interface Toast {
  id: number;
  kind: Kind;
  text: string;
}

const Ctx = createContext<(text: string, kind?: Kind) => void>(() => {});

/** Всплывающие статусы админки: «Сохранено», «Ошибка записи». Ошибка висит дольше и не пропадает при наведении. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((text: string, kind: Kind = "ok") => {
    if (!text) return;
    const id = ++seq.current;
    setList((l) => [...l.slice(-3), { id, kind, text }]);
  }, []);
  const drop = (id: number) => setList((l) => l.filter((t) => t.id !== id));
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="adm-toasts" role="region" aria-label="Уведомления">
        {list.map((t) => (
          <ToastItem key={t.id} t={t} onDone={() => drop(t.id)} />
        ))}
      </div>
    </Ctx.Provider>
  );
}

function ToastItem({ t, onDone }: { t: Toast; onDone: () => void }) {
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold) return;
    const ms = t.kind === "error" ? 9000 : 4000;
    const h = setTimeout(onDone, ms);
    return () => clearTimeout(h);
  }, [hold, t.kind, onDone]);
  return (
    <div className={`adm-toast ${t.kind}`} role={t.kind === "error" ? "alert" : "status"} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <span className="adm-toast-ic" aria-hidden="true">{t.kind === "ok" ? "✓" : t.kind === "error" ? "!" : "i"}</span>
      <span>{t.text}</span>
      <button type="button" onClick={onDone} aria-label="Закрыть уведомление">×</button>
    </div>
  );
}

export const useToast = () => useContext(Ctx);

type Result = { ok: boolean; message: string };

/**
 * Обёртка серверного действия для useActionState: ответ сразу уходит во всплывающий статус.
 * Статус живёт в каркасе админки, поэтому виден, даже если после сохранения форма пересоздаётся с новыми данными.
 */
export function useToastAction<S extends Result>(action: (prev: S, fd: FormData) => Promise<S>) {
  const toast = useToast();
  return useCallback(
    async (prev: S, fd: FormData) => {
      try {
        const r = await action(prev, fd);
        if (r.message) toast(r.message, r.ok ? "ok" : "error");
        return r;
      } catch (e) {
        toast("Ошибка записи — изменения не сохранены. Обновите страницу и попробуйте ещё раз", "error");
        throw e;
      }
    },
    [action, toast],
  );
}

/**
 * Сохранение редактора, который держит данные у себя (без <form>): снимок сохранённого, dirty, вызов и всплывающий статус.
 * После успешного сохранения снимок обновляется — кнопка гаснет.
 */
export function useSavedSnapshot<T>(value: T) {
  const toast = useToast();
  const [saved, setSaved] = useState(() => JSON.stringify(value));
  const dirty = JSON.stringify(value) !== saved;
  const commit = useCallback(
    async (run: () => Promise<Result>) => {
      const snap = JSON.stringify(value);
      try {
        const r = await run();
        toast(r.message, r.ok ? "ok" : "error");
        if (r.ok) setSaved(snap);
      } catch {
        toast("Ошибка записи — изменения не сохранены. Обновите страницу и попробуйте ещё раз", "error");
      }
    },
    [value, toast],
  );
  return { dirty, commit };
}
