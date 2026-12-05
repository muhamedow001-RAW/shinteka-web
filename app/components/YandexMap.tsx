"use client";
import { ymapsUrl } from "@/lib/site";
import { useEffect, useRef, useState } from "react";

export interface MapPoint { id: string; name: string; address: string; lat: number; lng: number; href?: string; hours?: string }

declare global {
  interface Window {
    ymaps?: {
      ready: (cb: () => void) => void;
      Map: new (el: HTMLElement, opts: object, o2?: object) => YMap;
      Placemark: new (coords: number[], props: object, opts: object) => unknown;
    };
  }
}
interface YMap {
  geoObjects: { add: (o: unknown) => void; getBounds: () => number[][] | null };
  setBounds: (b: number[][], o: object) => void;
  setCenter: (c: number[], zoom?: number) => void;
  container: { fitToViewport: () => void };
  destroy: () => void;
  events: { add: (e: string, cb: (ev: { get: (k: string) => number[] }) => void) => void };
}

// Названия и адреса точек вводятся в админке → в балун карты только экранированный текст (защита от XSS)
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const safeHref = (h?: string) => (h && /^\/[a-z0-9\-/]*$/i.test(h) ? h : "");

/** Карту грузим, только когда блок подходит к экрану (скорость: тяжёлый скрипт карт не мешает первой загрузке) */
export function whenNear(el: Element, cb: () => void): () => void {
  if (typeof IntersectionObserver === "undefined") { cb(); return () => {}; }
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); cb(); } }, { rootMargin: "300px" });
  io.observe(el);
  return () => io.disconnect();
}

let loader: Promise<void> | null = null;
export function loadYmaps(key: string) {
  if (window.ymaps) return Promise.resolve();
  loader ??= new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = `https://api-maps.yandex.ru/2.1/?lang=ru_RU&csp=true${key ? `&apikey=${encodeURIComponent(key)}` : ""}`;
    s.async = true;
    s.onload = () => res();
    s.onerror = () => rej(new Error("ymaps load failed"));
    document.head.appendChild(s);
  });
  return loader;
}

/** Яндекс Карта с метками всех точек. Без ключа (NEXT_PUBLIC_YMAPS_KEY) API может не загрузиться — тогда показываем список. */
export default function YandexMap({ points, apiKey, height = 420, onPick }: { points: MapPoint[]; apiKey: string; height?: number; onPick?: (lat: number, lng: number) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let map: YMap | null = null;
    let ro: ResizeObserver | null = null;
    let cancelled = false;
    const start = () => loadYmaps(apiKey)
      .then(() => window.ymaps!.ready(() => {
        if (cancelled || !el.current) return;
        const Y = window.ymaps!;
        map = new Y.Map(el.current, { center: [59.94, 30.36], zoom: 10, controls: ["zoomControl", "geolocationControl"] });
        for (const p of points) {
          map.geoObjects.add(new Y.Placemark([p.lat, p.lng], {
            hintContent: esc(p.name),
            balloonContentHeader: esc(p.name),
            balloonContentBody: `${esc(p.address)}${p.hours ? `<br>${esc(p.hours)}` : ""}`,
            balloonContentFooter: `${safeHref(p.href) ? `<a href="${safeHref(p.href)}">О точке и цены</a> · ` : ""}<a href="${esc(ymapsUrl(p.address))}" target="_blank" rel="noopener">Открыть в Яндекс Картах</a>`,
          }, { preset: "islands#yellowAutoIcon", iconColor: "#F2B705" }));
        }
        // границы считаем сами и пересчитываем, когда блок получил реальный размер (иначе зум уходит на весь мир)
        const fit = () => {
          if (!map) return;
          map.container.fitToViewport();
          if (points.length > 1) {
            const lats = points.map((p) => p.lat), lngs = points.map((p) => p.lng);
            map.setBounds([[Math.min(...lats), Math.min(...lngs)], [Math.max(...lats), Math.max(...lngs)]], { zoomMargin: 40 });
          } else if (points[0]) {
            map.setCenter([points[0].lat, points[0].lng], 14);
          }
        };
        fit();
        ro = new ResizeObserver(() => fit());
        ro.observe(el.current);
        if (onPick) map.events.add("click", (ev) => { const c = ev.get("coords"); onPick(c[0], c[1]); });
      }))
      .catch(() => setFailed(true));
    const stopWatch = el.current ? whenNear(el.current, () => void start()) : () => {};
    return () => { cancelled = true; stopWatch(); ro?.disconnect(); map?.destroy(); };
  }, [points, apiKey, onPick]);

  if (failed) {
    return (
      <div className="map-fallback" style={{ minHeight: height }}>
        <p className="small muted">Карта не загрузилась. Наши точки:</p>
        <ul>{points.map((p) => <li key={p.id}><b>{p.name}</b> — {p.address} · <a href={`https://yandex.ru/maps/?pt=${p.lng},${p.lat}&z=16&l=map`} target="_blank" rel="noopener">открыть в Яндекс Картах</a></li>)}</ul>
      </div>
    );
  }
  return <div ref={el} className="ymap" style={{ height }} role="region" aria-label="Карта точек шиномонтажа" />;
}
