"use client";
import { useEffect, useRef, useState } from "react";
import { loadYmaps, whenNear } from "./YandexMap";
import { zoneAt, type Delivery, type LatLng, type Zone } from "@/lib/delivery";

const rub = (n: number) => n.toLocaleString("ru-RU") + " ₽";

// минимум API Яндекс Карт, который здесь нужен
interface GeoObj { events: { add: (e: string, cb: (ev: Ev) => void) => void }; geometry: { getCoordinates: () => LatLng[][] }; editor: { startEditing: () => void } }
interface Ev { get: (k: string) => number[] }
interface YM {
  ready: (cb: () => void) => void;
  Map: new (el: HTMLElement, o: object) => { geoObjects: { add: (o: unknown) => void }; events: { add: (e: string, cb: (ev: Ev) => void) => void }; destroy: () => void; container: { fitToViewport: () => void } };
  Polygon: new (c: LatLng[][], p: object, o: object) => GeoObj;
}

/**
 * Карта зон доставки. Клик по карте → зона и цена.
 * editable — для админки: вершины зон двигаются мышью, onChange получает новые границы.
 */
export default function ZonesMap({ data, apiKey, height = 460, editable, onChange }: { data: Delivery; apiKey: string; height?: number; editable?: boolean; onChange?: (zones: Zone[]) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [hit, setHit] = useState<{ zone?: Zone } | null>(null);
  const zonesRef = useRef<Zone[]>(data.zones);
  const changeRef = useRef(onChange);
  useEffect(() => { changeRef.current = onChange; }, [onChange]);

  useEffect(() => {
    let map: InstanceType<YM["Map"]> | null = null;
    let cancelled = false;
    zonesRef.current = data.zones.map((z) => ({ ...z, poly: [...z.poly] }));
    const start = () => loadYmaps(apiKey)
      .then(() => (window.ymaps as unknown as YM).ready(() => {
        if (cancelled || !el.current) return;
        const Y = window.ymaps as unknown as YM;
        map = new Y.Map(el.current, { center: [59.94, 30.36], zoom: 9, controls: ["zoomControl", "geolocationControl"] });
        const pick = (c: number[]) => setHit({ zone: zoneAt({ ...data, zones: zonesRef.current }, [c[0], c[1]]) });
        // большие зоны снизу, центр сверху — клик попадает в самую узкую зону
        [...zonesRef.current].reverse().forEach((z) => {
          const poly = new Y.Polygon([z.poly], { hintContent: `${z.name}: ${rub(z.price)}` }, { fillColor: z.color, fillOpacity: 0.22, strokeColor: z.color, strokeWidth: 2 });
          poly.events.add("click", (ev) => pick(ev.get("coords")));
          if (editable) {
            poly.editor.startEditing();
            poly.events.add("geometrychange", () => {
              const ring = poly.geometry.getCoordinates()[0] ?? [];
              // Яндекс замыкает контур повтором первой вершины — убираем
              const pts = ring.length > 1 && ring[0][0] === ring.at(-1)![0] && ring[0][1] === ring.at(-1)![1] ? ring.slice(0, -1) : ring;
              zonesRef.current = zonesRef.current.map((x) => (x.id === z.id ? { ...x, poly: pts.map(([a, b]) => [+a.toFixed(5), +b.toFixed(5)] as LatLng) } : x));
              changeRef.current?.(zonesRef.current);
            });
          }
          map!.geoObjects.add(poly);
        });
        map.events.add("click", (ev) => pick(ev.get("coords")));
      }))
      .catch(() => setFailed(true));
    // в админке карта нужна сразу, на сайте — когда блок подходит к экрану
    const stopWatch = editable || !el.current ? (void start(), () => {}) : whenNear(el.current, () => void start());
    return () => { cancelled = true; stopWatch(); map?.destroy(); };
  }, [data, apiKey, editable]);

  return (
    <div className="zones">
      {failed ? (
        <div className="map-fallback" style={{ minHeight: 120 }}><p className="small muted">Карта не загрузилась. Цены по зонам — в списке.</p></div>
      ) : (
        <div ref={el} className="ymap" style={{ height }} role="region" aria-label="Карта зон доставки" />
      )}
      <div className="zones-side">
        {!editable && (
          <div className="zones-hit" aria-live="polite">
            {!hit ? <span className="muted">Нажмите на карте место доставки — покажем цену.</span>
              : hit.zone ? <><span className="small muted">{hit.zone.name}</span><b className="num">{rub(hit.zone.price)}</b></>
              : <><span className="small muted">Вне зон доставки</span><b>По договорённости</b></>}
          </div>
        )}
        <ul className="zones-list">
          {data.zones.map((z) => <li key={z.id}><i style={{ background: z.color }} aria-hidden="true" /><span>{z.name}</span><b className="num">{rub(z.price)}</b></li>)}
        </ul>
        <p className="small muted">{data.note}</p>
      </div>
    </div>
  );
}
