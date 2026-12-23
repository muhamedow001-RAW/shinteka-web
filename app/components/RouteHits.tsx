"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { isPrivatePath } from "@/lib/private-path";

type W = Window & { ym?: (id: number, m: string, url: string, o?: object) => void; _tmr?: { push: (o: object) => void } };

/** Переходы внутри сайта без перезагрузки: отправляем просмотр в Метрику и VK (GA4 считает их сам) */
export default function RouteHits({ ym, vk }: { ym: string; vk: string }) {
  const path = usePathname();
  const sp = useSearchParams();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; } // первый просмотр отправляет сам счётчик
    if (isPrivatePath(path)) return;
    const w = window as W;
    const url = location.href;
    if (ym && w.ym) w.ym(Number(ym), "hit", url, { referer: document.referrer });
    if (vk && w._tmr) w._tmr.push({ id: vk, type: "pageView", url, start: Date.now() });
  }, [path, sp, ym, vk]);
  return null;
}
