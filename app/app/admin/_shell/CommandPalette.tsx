"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "./icons";
import { NAV_ITEMS } from "./nav";

export type SearchKind = "section" | "order" | "call" | "lead" | "brand" | "size";

export interface SearchEntry {
  kind: SearchKind;
  label: string;
  hint?: string;
  href: string;
  /** открыть в новой вкладке (страница витрины) */
  external?: boolean;
  /** по чему ищем: номер, имя, телефон (цифрами), слова */
  text: string;
}

const KIND: Record<SearchKind, { title: string; icon: IconName }> = {
  section: { title: "Разделы", icon: "dashboard" },
  order: { title: "Заказы", icon: "cart" },
  call: { title: "Звонки", icon: "phone" },
  lead: { title: "Заявки партнёров", icon: "handshake" },
  brand: { title: "Бренды", icon: "tire" },
  size: { title: "Размеры на сайте", icon: "hash" },
};
const ORDER: SearchKind[] = ["section", "order", "call", "lead", "brand", "size"];
const PER_KIND = 6;

const SECTIONS: SearchEntry[] = NAV_ITEMS.map((i) => ({ kind: "section", label: i.label, href: i.href, text: `${i.label} ${i.keywords ?? ""}`.toLowerCase() }));

const digits = (s: string) => s.replace(/\D/g, "");
const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").trim();

/** Основа слова без окончания: «доставки» → «достав», «заказов» → «заказ» (короткие слова — целиком) */
const stem = (w: string) => (w.length > 4 && /[а-я]/.test(w) ? w.slice(0, Math.max(4, w.length - 2)) : w);

/** Совпадение: все слова запроса (по основе) есть в тексте; запрос из цифр (≥3) ищем и по цифрам телефона/номера */
export function matchEntry(e: SearchEntry, q: string): boolean {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return e.kind === "section";
  const text = norm(e.text);
  const d = digits(q);
  if (d.length >= 3 && digits(e.text).includes(d)) return true;
  return words.every((w) => text.includes(stem(w)));
}

/** Поиск по админке: разделы, заказы (номер, телефон, имя), звонки, заявки, бренды, размеры. Клавиши ↑ ↓ Enter Esc. */
export default function CommandPalette({ index, onClose }: { index: SearchEntry[]; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    input.current?.focus();
  }, []);

  const results = useMemo(() => {
    const all = [...SECTIONS, ...index];
    const out: SearchEntry[] = [];
    for (const k of ORDER) out.push(...all.filter((e) => e.kind === k && matchEntry(e, q)).slice(0, q ? PER_KIND : 20));
    return out;
  }, [q, index]);

  const go = (e: SearchEntry | undefined) => {
    if (!e) return;
    onClose();
    if (e.external) window.open(e.href, "_blank", "noopener");
    else router.push(e.href);
  };

  const onKey = (ev: React.KeyboardEvent) => {
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      setSel((s) => Math.min(s + 1, results.length - 1));
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      setSel((s) => Math.max(s - 1, 0));
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      go(results[sel]);
    }
  };

  let last: SearchKind | null = null;
  return (
    <dialog ref={dialog} className="adm-cmd" aria-label="Поиск по админке" onClose={onClose} onCancel={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <div className="adm-cmd-box" onKeyDown={onKey}>
        <div className="adm-cmd-input">
          <Icon name="search" />
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            placeholder="Номер заказа, телефон, имя, бренд, размер или раздел"
            aria-label="Что найти"
            role="combobox"
            aria-expanded="true"
            aria-controls="adm-cmd-list"
            aria-activedescendant={results[sel] ? `adm-cmd-${sel}` : undefined}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="adm-kbd">Esc</kbd>
        </div>
        <ul className="adm-cmd-list" id="adm-cmd-list" role="listbox">
          {results.map((e, i) => {
            const head = e.kind !== last ? KIND[e.kind].title : null;
            last = e.kind;
            return (
              <li key={`${e.kind}:${e.href}:${i}`} role="presentation">
                {head && <p className="adm-cmd-head">{head}</p>}
                <button
                  type="button"
                  id={`adm-cmd-${i}`}
                  role="option"
                  aria-selected={i === sel}
                  className={`adm-cmd-item${i === sel ? " on" : ""}`}
                  onMouseEnter={() => setSel(i)}
                  onClick={() => go(e)}
                >
                  <Icon name={KIND[e.kind].icon} size={18} />
                  <span className="adm-cmd-label">{e.label}</span>
                  {e.hint && <span className="adm-cmd-hint">{e.hint}</span>}
                  {e.external && <Icon name="external" size={16} />}
                </button>
              </li>
            );
          })}
          {!results.length && <li className="adm-cmd-empty">Ничего не нашлось. Ищите по номеру заказа (начинается с W), последним цифрам телефона, имени, бренду или размеру — например, 205 55 16.</li>}
        </ul>
        <p className="adm-cmd-foot">↑ ↓ — выбрать · Enter — открыть · Esc — закрыть</p>
      </div>
    </dialog>
  );
}
