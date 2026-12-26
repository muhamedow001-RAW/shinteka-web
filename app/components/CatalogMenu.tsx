"use client";
import Link from "@/components/Link";
import { useEffect, useRef, useState } from "react";

export interface MenuLink { href: string; label: string; count?: number }
export interface MenuData { seasons: MenuLink[]; diameters: MenuLink[]; sizes: MenuLink[]; brands: MenuLink[]; extra: MenuLink[]; mobile: MenuLink[] }

/** Открыть меню из другого места (нижняя панель на телефоне) */
export const openCatalog = () => window.dispatchEvent(new Event("shk:catalog"));

function Col({ title, items, chips }: { title: string; items: MenuLink[]; chips?: boolean }) {
  return (
    <div className="mm-col">
      <p className="mm-h">{title}</p>
      <ul className={chips ? "mm-chips" : undefined}>
        {items.map((x) => <li key={x.href}><Link href={x.href}>{x.label}{x.count !== undefined && <span className="mm-n">{x.count}</span>}</Link></li>)}
      </ul>
    </div>
  );
}

/**
 * Мега-меню «Каталог шин»: на десктопе — панель под шапкой, на телефоне — экран поверх страницы.
 * Ссылки всегда в DOM (панель только скрыта) — поисковик видит перелинковку на посадочные.
 */
export default function CatalogMenu({ data }: { data: MenuData }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && document.documentElement.classList.contains("mm-lock")) { setOpen(false); btn.current?.focus(); } };
    window.addEventListener("shk:catalog", onOpen);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("shk:catalog", onOpen); window.removeEventListener("keydown", onKey); };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("mm-lock", open);
  }, [open]);
  return (
    <>
      <button ref={btn} type="button" className="mm-btn" aria-expanded={open} aria-controls="catalog-menu" onClick={() => setOpen((v) => !v)}>
        <span className="mm-burger" aria-hidden="true"><i /><i /><i /></span>
        <span className="mm-btn-text">Каталог шин</span>
      </button>
      <div className="mm-backdrop" hidden={!open} onClick={() => setOpen(false)} />
      <div
        id="catalog-menu"
        className={`mm${open ? " is-open" : ""}`}
        aria-label="Каталог шин"
        role="dialog"
        onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}
      >
        <div className="wrap mm-in">
          <div className="mm-head">
            <b>Каталог шин</b>
            <button type="button" className="mm-close" aria-label="Закрыть меню" onClick={() => setOpen(false)}>×</button>
          </div>
          <ul className="mm-mobile">{data.mobile.map((x) => <li key={x.href}><Link href={x.href}>{x.label}</Link></li>)}</ul>
          <div className="mm-grid">
            <Col title="Сезон" items={data.seasons} />
            <Col title="Диаметр" items={data.diameters} chips />
            <Col title="Популярные размеры" items={data.sizes} />
            <Col title="Бренды" items={[...data.brands, { href: "/brendy/", label: "Все бренды →" }]} />
          </div>
          <div className="mm-extra">{data.extra.map((x) => <Link key={x.href} href={x.href}>{x.label}</Link>)}</div>
        </div>
      </div>
    </>
  );
}
