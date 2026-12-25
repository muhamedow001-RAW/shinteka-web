"use client";

import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import CommandPalette, { type SearchEntry } from "./CommandPalette";
import { Icon } from "./icons";
import { NAV, navFor, type BadgeKey } from "./nav";
import { ToastProvider } from "./toast";

export interface SystemStatus {
  ok: boolean;
  /** «Tires Sync: обмен 5 мин назад» */
  text: string;
}

interface Props {
  badges: Record<BadgeKey, number>;
  status: SystemStatus;
  index: SearchEntry[];
  logout: () => Promise<void>;
  children: React.ReactNode;
}

const COLLAPSE_KEY = "adm-collapsed";

/** Каркас админки: левое меню (сворачивается; на телефоне — выезжает), верхняя панель, поиск Ctrl+K */
export default function AdminShell({ badges, status, index, logout, children }: Props) {
  const pathname = usePathname() ?? "/admin/";
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const current = navFor(pathname);

  // состояние «свёрнуто» помним между визитами; читаем после гидрации, чтобы разметка сервера и клиента совпала
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    setReady(true); // data-ready: страница ожила (тесты ждут его перед вводом)
  }, []);
  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });
  };

  // переход по меню на телефоне закрывает выезжающую панель
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDrawer(false);
  }, [pathname]);

  // Ctrl+K / ⌘K — поиск; «/» — тоже, если фокус не в поле ввода
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setSearch(true);
      } else if (e.key === "Escape") setDrawer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const total = badges.orders + badges.calls + badges.leads + badges.articles;

  return (
    <ToastProvider>
    <div className={`adm-app${collapsed ? " is-collapsed" : ""}${drawer ? " is-drawer" : ""}`} data-ready={ready || undefined}>
      <aside className="adm-side" id="adm-side" aria-label="Разделы админки">
        <div className="adm-side-head">
          <Link href="/admin/" className="adm-brand" title="Сводка">
            <span className="adm-brand-mark" aria-hidden="true">Ш</span>
            <span className="adm-label">Шинтека · админка</span>
          </Link>
          <button type="button" className="adm-icon-btn adm-only-mobile" onClick={() => setDrawer(false)} aria-label="Закрыть меню">
            <Icon name="x" />
          </button>
        </div>
        <nav className="adm-menu">
          {NAV.map((g) => (
            <div key={g.title} className="adm-group">
              <p className="adm-group-title adm-label">{g.title}</p>
              <ul>
                {g.items.map((it) => {
                  const n = it.badge ? badges[it.badge] : 0;
                  const active = current?.href === it.href;
                  return (
                    <li key={it.href}>
                      <Link href={it.href} className={`adm-link${active ? " on" : ""}`} aria-current={active ? "page" : undefined} title={collapsed ? it.label : undefined}>
                        <Icon name={it.icon} />
                        <span className="adm-label">{it.label}</span>
                        {n > 0 && (
                          <span className="adm-badge" aria-label={`новых: ${n}`}>
                            {n}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="adm-side-foot">
          <p className={`adm-sys ${status.ok ? "ok" : "bad"}`} title={status.text}>
            <span className="adm-dot" aria-hidden="true" />
            <span className="adm-label">{status.text}</span>
          </p>
          <form action={logout}>
            <button className="adm-link adm-logout" title={collapsed ? "Выйти" : undefined}>
              <Icon name="logout" />
              <span className="adm-label">Выйти</span>
            </button>
          </form>
          <button type="button" className="adm-link adm-collapse adm-only-desktop" onClick={toggleCollapsed} aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"} title={collapsed ? "Развернуть меню" : undefined}>
            <Icon name="collapse" />
            <span className="adm-label" aria-hidden="true">Свернуть меню</span>
          </button>
        </div>
      </aside>
      <div className="adm-scrim" onClick={() => setDrawer(false)} aria-hidden="true" />

      <div className="adm-main">
        <header className="adm-top">
          <button type="button" className="adm-icon-btn adm-only-mobile" onClick={() => setDrawer(true)} aria-label="Меню" aria-controls="adm-side" aria-expanded={drawer}>
            <Icon name="menu" />
            {total > 0 && <span className="adm-dot-badge" aria-hidden="true" />}
          </button>
          <p className="adm-title">{current?.label ?? "Админка"}</p>
          <button type="button" className="adm-search-btn" onClick={() => setSearch(true)} aria-label="Поиск по админке (Ctrl+K)">
            <Icon name="search" size={18} />
            <span className="adm-search-text">Поиск: заказ, телефон, раздел…</span>
            <kbd className="adm-kbd">Ctrl K</kbd>
          </button>
          {current?.site && (
            <a href={current.site} target="_blank" rel="noopener" className="btn btn-quiet btn-sm adm-top-link" title="Открыть эту страницу на сайте в новой вкладке">
              <Icon name="eye" size={18} />
              <span>На сайте</span>
            </a>
          )}
          <a href="/" target="_blank" rel="noopener" className="btn btn-secondary btn-sm adm-top-link" title="Витрина в новой вкладке">
            <Icon name="external" size={18} />
            <span>Открыть сайт</span>
          </a>
        </header>
        <main className="adm-content adm" id="main">
          {children}
        </main>
      </div>

      {search && <CommandPalette index={index} onClose={() => setSearch(false)} />}
    </div>
    </ToastProvider>
  );
}
