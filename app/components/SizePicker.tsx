"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
export const WIDTHS = range(145, 325, 10);
export const PROFILES = range(30, 85, 5);
export const DIAMS = range(13, 23, 1);
/** Размер со страницы, которого нет в списке, — тоже в выборе: иначе браузер молча покажет первый */
const withValue = (list: number[], v?: number) => (v && !list.includes(v) ? [...list, v].sort((a, b) => a - b) : list);

/** brand — поиск только по бренду (страница бренда): /shiny/<сезон>/<бренд>/<размер>/ */
export default function SizePicker({ initial, brand }: { initial?: { width?: number; profile?: number; diameter?: number; season?: string }; brand?: string }) {
  const router = useRouter();
  const [w, setW] = useState(String(initial?.width ?? 205));
  const [p, setP] = useState(String(initial?.profile ?? 55));
  const [d, setD] = useState(String(initial?.diameter ?? 16));
  const [s, setS] = useState(initial?.season ?? "zimnie");
  return (
    <form
      className="picker"
      onSubmit={(e) => {
        e.preventDefault();
        const parts = [s, brand, `${w}-${p}-r${d}`].filter(Boolean);
        router.push(`/shiny/${parts.join("/")}/`);
      }}
    >
      <div className="field"><label htmlFor="pw">Ширина</label><select id="pw" value={w} onChange={(e) => setW(e.target.value)}>{withValue(WIDTHS, initial?.width).map((x) => <option key={x}>{x}</option>)}</select></div>
      <div className="field"><label htmlFor="pp">Профиль</label><select id="pp" value={p} onChange={(e) => setP(e.target.value)}>{withValue(PROFILES, initial?.profile).map((x) => <option key={x}>{x}</option>)}</select></div>
      <div className="field"><label htmlFor="pd">Диаметр</label><select id="pd" value={d} onChange={(e) => setD(e.target.value)}>{withValue(DIAMS, initial?.diameter).map((x) => <option key={x} value={x}>R{x}</option>)}</select></div>
      <div className="field"><label htmlFor="ps">Сезон</label>
        <select id="ps" value={s} onChange={(e) => setS(e.target.value)}>
          <option value="zimnie">Зимние</option><option value="letnie">Летние</option><option value="vsesezonnye">Всесезонные</option><option value="">Любой</option>
        </select>
      </div>
      <button className="btn btn-primary" type="submit">Подобрать</button>
    </form>
  );
}
