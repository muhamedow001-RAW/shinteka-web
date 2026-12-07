"use client";

import { useEffect, useRef } from "react";
import { useToast } from "./toast";

/**
 * Сообщение после перехода (?msg=… от серверного действия с redirect) — всплывающим статусом, один раз;
 * параметр убираем из адреса, чтобы при обновлении страницы сообщение не повторялось.
 */
export default function Flash({ msg, error }: { msg?: string; error?: boolean }) {
  const toast = useToast();
  const shown = useRef(false);
  useEffect(() => {
    if (!msg || shown.current) return;
    shown.current = true;
    toast(msg.slice(0, 200), error ? "error" : "ok");
    const u = new URL(location.href);
    u.searchParams.delete("msg");
    history.replaceState(history.state, "", u.pathname + u.search + u.hash);
  }, [msg, error, toast]);
  return null;
}
