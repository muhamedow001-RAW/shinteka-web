import Link from "next/link";
import type { Tile } from "@/lib/sections";

// Крупные разделы под шапкой — жалоба владельца 01.12: «разделы мелко в шапке, не видно».
// Только разделы, у которых есть страница; «Диски» появятся вместе с каталогом дисков.
const I = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const ITEMS: { href: string; label: string; d: string }[] = [
  { href: "/shiny/zimnie/", label: "Зимние шины", d: "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 4l3 2 3-2M9 20l3-2 3 2" },
  { href: "/shiny/letnie/", label: "Летние шины", d: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" },
  { href: "/shiny-s-ustanovkoy/", label: "Шины с установкой", d: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" },
  { href: "/shinomontazh/ceny/", label: "Цены на шиномонтаж", d: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z" },
  { href: "/shinomontazh/ceny/#hranenie", label: "Хранение шин", d: "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10" },
  { href: "/dostavka/", label: "Доставка", d: "M2 6h12v10H2zM14 10h4l3 3v3h-7M6 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM17 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" },
  { href: "/sovety/kalkulyator-shin/", label: "Шинный калькулятор", d: "M6 3h12v18H6zM9 7h6M9 11h1M12 11h1M15 11h0M9 14h1M12 14h1M9 17h1M12 17h1M15 14v3" },
  { href: "/tochki/", label: "Адреса точек", d: "M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zM12 6.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" },
];

/** Версия 1 — прежний ряд; версия 2 — товарные разделы в порядке по сезону (lib/sections.ts, админка «Главная») */
export default function SectionsBar({ tiles }: { tiles?: Tile[] }) {
  const items = tiles ?? ITEMS;
  return (
    <nav className="secbar" aria-label="Разделы">
      <div className="wrap secbar-in">
        {items.map((x) => (
          <Link key={x.label} href={x.href} className="secbar-i"><span className="secbar-ic"><I d={x.d} /></span>{x.label}</Link>
        ))}
      </div>
    </nav>
  );
}
