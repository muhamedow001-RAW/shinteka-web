"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

const WIDTHS = [155, 165, 175, 185, 195, 205, 215, 225, 235, 245, 255, 265, 275];
const PROFILES = [35, 40, 45, 50, 55, 60, 65, 70, 75];
const DIAMS = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22];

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
      <div className="field"><label htmlFor="pw">Ширина</label><select id="pw" value={w} onChange={(e) => setW(e.target.value)}>{WIDTHS.map((x) => <option key={x}>{x}</option>)}</select></div>
      <div className="field"><label htmlFor="pp">Профиль</label><select id="pp" value={p} onChange={(e) => setP(e.target.value)}>{PROFILES.map((x) => <option key={x}>{x}</option>)}</select></div>
      <div className="field"><label htmlFor="pd">Диаметр</label><select id="pd" value={d} onChange={(e) => setD(e.target.value)}>{DIAMS.map((x) => <option key={x} value={x}>R{x}</option>)}</select></div>
      <div className="field"><label htmlFor="ps">Сезон</label>
        <select id="ps" value={s} onChange={(e) => setS(e.target.value)}>
          <option value="zimnie">Зимние</option><option value="letnie">Летние</option><option value="vsesezonnye">Всесезонные</option><option value="">Любой</option>
        </select>
      </div>
      <button className="btn btn-primary" type="submit">Подобрать</button>
    </form>
  );
}
