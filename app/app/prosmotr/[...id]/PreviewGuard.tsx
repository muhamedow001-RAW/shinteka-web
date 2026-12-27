"use client";
import { useEffect } from "react";

/** Предпросмотр только показывает: ссылки не уводят, формы и кнопки ничего не отправляют. Раскрывающиеся вопросы работают. */
export default function PreviewGuard() {
  useEffect(() => {
    const stop = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const click = (e: Event) => { if ((e.target as Element | null)?.closest?.("a, button, input[type=submit]")) stop(e); };
    window.addEventListener("click", click, true);
    window.addEventListener("auxclick", click, true);
    window.addEventListener("submit", stop, true);
    return () => {
      window.removeEventListener("click", click, true);
      window.removeEventListener("auxclick", click, true);
      window.removeEventListener("submit", stop, true);
    };
  }, []);
  return null;
}
