"use client";

import { useEffect, useRef, useState } from "react";

const MSG = "Есть несохранённые изменения. Уйти со страницы без сохранения?";

/**
 * Несохранённые правки формы: dirty = после любого ввода, сбрасывается reset() (после успешного сохранения).
 * Пока dirty — предупреждение при закрытии вкладки и при переходе по ссылкам админки.
 */
export function useUnsaved(form: React.RefObject<HTMLFormElement | null>) {
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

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
  }, [form]);

  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = MSG;
    };
    // переходы внутри приложения (Next Link) beforeunload не вызывают — ловим клик по ссылке
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin === location.origin && url.pathname === location.pathname) return; // якорь на этой же странице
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

  return { dirty, reset: () => setDirty(false), markDirty: () => setDirty(true) };
}
