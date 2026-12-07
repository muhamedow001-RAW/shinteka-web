"use client";

import { useEffect, useRef, useState } from "react";

const MSG = "Есть несохранённые изменения. Уйти со страницы без сохранения?";

/** Пока dirty — предупреждение при закрытии вкладки и при переходе по ссылкам админки (Next Link beforeunload не вызывает) */
export function useLeaveGuard(dirty: boolean) {
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = MSG;
    };
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) return; // якорь на этой же странице
      if (!confirm(MSG)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
}

/**
 * Несохранённые правки обычной формы: dirty = после любого ввода, сбрасывается reset() (после успешного сохранения).
 * Для редакторов, которые держат данные в состоянии, — useLeaveGuard(сравнение с сохранённым).
 */
export function useUnsaved(form: React.RefObject<HTMLFormElement | null>, formKey?: unknown) {
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  useLeaveGuard(dirty);

  useEffect(() => {
    const f = form.current;
    if (!f) return;
    // Отметку ставим на следующем такте: перерисовка прямо в этом событии (до обработчика React) возвращает
    // управляемому полю старое значение — первая правка после загрузки терялась (нашёл e2e, 07.12)
    const mark = () => {
      if (!dirtyRef.current) setTimeout(() => setDirty(true), 0);
    };
    f.setAttribute("data-ready", "1"); // форма ожила — можно вводить (по этой метке ждут тесты)
    f.addEventListener("input", mark);
    f.addEventListener("change", mark);
    return () => {
      f.removeEventListener("input", mark);
      f.removeEventListener("change", mark);
    };
  }, [form, formKey]); // formKey — форма пересоздаётся (key) после ответа сервера: слушаем новую

  return { dirty, reset: () => setDirty(false), markDirty: () => setDirty(true) };
}
