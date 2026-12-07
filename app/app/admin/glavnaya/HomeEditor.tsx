"use client";
import SaveBar from "../_shell/SaveBar";
import { useSavedSnapshot } from "../_shell/toast";
import { useLeaveGuard } from "../_shell/unsaved";
import { useState, useTransition } from "react";
import { BLOCKS, type HomeBlock } from "@/lib/home";
import { saveHomeBlocks } from "./actions";

/** Блоки, у которых пустые тексты подставляются по сезону */
const SEASONAL = new Set(["hero", "hits", "sizes", "advice"]);
const itemsToText = (b: HomeBlock) => (b.items ?? []).map((x) => `${x.title} | ${x.text}`).join("\n");
const textToItems = (s: string) => s.split("\n").map((l) => l.split("|")).filter((p) => p[0]?.trim()).map(([t, x]) => ({ title: t.trim(), text: (x ?? "").trim() }));

/** Блоки главной: стрелками — порядок, галочкой — показать/скрыть, поля — тексты. «Текст с кнопкой» можно добавлять и удалять. */
export default function HomeEditor({ initial }: { initial: HomeBlock[] }) {
  const [blocks, setBlocks] = useState(initial);
  const [items, setItems] = useState<Record<string, string>>(() => Object.fromEntries(initial.map((b) => [b.id, itemsToText(b)])));
  const [open, setOpen] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { dirty, commit } = useSavedSnapshot({ blocks, items });
  useLeaveGuard(dirty);

  const set = (id: string, patch: Partial<HomeBlock>) => setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const move = (i: number, d: -1 | 1) => setBlocks((bs) => {
    const j = i + d;
    if (j < 0 || j >= bs.length) return bs;
    const n = [...bs];
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });
  const add = () => {
    const id = `t${Date.now() % 1_000_000}`;
    setBlocks((bs) => [...bs, { id, type: "text", visible: true, title: "Новый блок", text: "", link: { label: "", href: "" } }]);
    setOpen(id);
  };
  const save = () => start(async () => {
    const out = blocks.map((b) => (BLOCKS[b.type].items ? { ...b, items: textToItems(items[b.id] ?? "") } : b));
    await commit(() => saveHomeBlocks(out));
  });

  return (
    <div className="stack">
      <ol className="hb-list">
        {blocks.map((b, i) => {
          const meta = BLOCKS[b.type];
          const isOpen = open === b.id;
          return (
            <li key={b.id} className={`hb${b.visible ? "" : " off"}`}>
              <div className="hb-head">
                <span className="hb-n num">{i + 1}</span>
                <div className="hb-name"><b>{meta.name}</b>{meta.title && b.title && <span className="small muted">{b.title}</span>}</div>
                <label className="row small"><input type="checkbox" checked={b.visible} onChange={(e) => set(b.id, { visible: e.target.checked })} />Показывать</label>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Выше: ${meta.name}`}>↑</button>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => move(i, 1)} disabled={i === blocks.length - 1} aria-label={`Ниже: ${meta.name}`}>↓</button>
                {(meta.title || meta.text || meta.items || meta.link) && <button type="button" className="btn btn-quiet btn-sm" onClick={() => setOpen(isOpen ? null : b.id)} aria-expanded={isOpen}>{isOpen ? "Свернуть" : "Изменить"}</button>}
                {meta.many && <button type="button" className="btn btn-quiet btn-sm" onClick={() => setBlocks((bs) => bs.filter((x) => x.id !== b.id))}>Удалить</button>}
              </div>
              {isOpen && (
                <div className="adm-form hb-body">
                  {meta.title && <label className="field full">Заголовок<input value={b.title} maxLength={160} placeholder={SEASONAL.has(b.type) ? "Пусто — по сезону" : undefined} onChange={(e) => set(b.id, { title: e.target.value })} /></label>}
                  {meta.text && <label className="field full">{b.type === "sizes" ? "Подзаголовок (диаметры)" : "Текст"}<textarea rows={b.type === "text" ? 6 : 3} value={b.text} maxLength={1200} placeholder={SEASONAL.has(b.type) && b.type !== "hero" ? "Пусто — по сезону" : undefined} onChange={(e) => set(b.id, { text: e.target.value })} /></label>}
                  {meta.items && <label className="field full">Пункты — по строке: «Заголовок | пояснение»<textarea rows={5} value={items[b.id] ?? ""} onChange={(e) => setItems((s) => ({ ...s, [b.id]: e.target.value }))} /></label>}
                  {meta.link && <>
                    <label className="field">Текст ссылки / кнопки<input value={b.link?.label ?? ""} maxLength={60} placeholder={SEASONAL.has(b.type) ? "Пусто — по сезону" : undefined} onChange={(e) => set(b.id, { link: { href: b.link?.href ?? "", label: e.target.value } })} /></label>
                    <label className="field">Адрес (например, /tochki/ или https://…)<input value={b.link?.href ?? ""} maxLength={300} onChange={(e) => set(b.id, { link: { label: b.link?.label ?? "", href: e.target.value } })} /></label>
                  </>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="row">
        <button type="button" className="btn btn-quiet" onClick={add}>+ Добавить блок «Текст с кнопкой»</button>
      </div>
      <SaveBar dirty={dirty} pending={pending} onSave={save} label="Сохранить блоки">
        <a href="/" target="_blank" rel="noopener" className="small">Открыть главную ↗</a>
      </SaveBar>
    </div>
  );
}
