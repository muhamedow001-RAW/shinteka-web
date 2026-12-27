import "server-only";
import { cache } from "react";
import { randomBytes } from "crypto";
import { homeToEdit } from "../home";
import { shared } from "../shared";
import { listDataDir, readIfExists, setAside, transaction, write } from "../store";
import { diffEdits, fitEdit } from "./edit";
import { EMPTY_EDIT, type Change, type HistoryEntry, type PageDef, type PageEdit, type PageFile } from "./types";

// Правки текстов: data/texts/<страница>.json и data/texts/stati/<статья>.json. Нет файла — на сайте исходные тексты из кода.
export const HISTORY_KEEP = 60;
const ID = /^(stati\/)?[a-z0-9]+(?:-[a-z0-9]+)*$/;
const fileName = (id: string) => {
  if (!ID.test(id)) throw new Error("Неизвестная страница");
  return `texts/${id}.json`;
};

/** Для админки: нечитаемый файл — ошибка, чтобы сохранение не затёрло историю */
export async function readPageFile(id: string): Promise<PageFile> {
  const f = await readIfExists<PageFile>(fileName(id));
  if (f) {
    if (!f.edit?.texts || !Array.isArray(f.history)) throw new SyntaxError(`Файл правок ${id} повреждён`);
    return f;
  }
  const old = id === "glavnaya" ? await readIfExists<unknown>("home.json") : null; // главная до 27.12 хранилась там
  return { edit: old ? homeToEdit(old) : EMPTY_EDIT, history: [] };
}

/** Для редактора: повреждённый файл не закрывает страницу — правки начинаются заново, а сам файл при сохранении откладывается рядом */
export async function openPageFile(id: string): Promise<PageFile & { broken?: boolean }> {
  try {
    return await readPageFile(id);
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e;
    return { edit: EMPTY_EDIT, history: [], broken: true };
  }
}

/** Предпросмотр: черновик действует только внутри одного запроса страницы /prosmotr/ */
const slot = cache((): { id?: string; edit?: PageEdit } => ({}));
export function setPreview(id: string, edit: PageEdit) {
  Object.assign(slot(), { id, edit });
}

/** Для сайта: файл не прочитался — показываем исходные тексты, страница не падает */
export async function pageEdit(id: string): Promise<PageEdit> {
  const s = slot();
  if (s.id === id && s.edit) return s.edit;
  try {
    return (await readPageFile(id)).edit;
  } catch (e) {
    console.error(`Тексты страницы ${id} не прочитались — показан исходный текст`, e);
    return EMPTY_EDIT;
  }
}

/** Номер последней правки: по нему видно, что страницу успели изменить в другой вкладке */
export const revOf = (f: PageFile & { broken?: boolean }) => (f.broken ? "broken" : f.history[0]?.id ?? "0");

export type SaveResult = { status: "saved"; changes: Change[]; rev: string } | { status: "same"; rev: string } | { status: "conflict" };

export function savePageEdit(d: PageDef, edit: PageEdit, rev: string): Promise<SaveResult> {
  return transaction(async () => {
    const f = await openPageFile(d.id);
    if (revOf(f) !== rev) return { status: "conflict" };
    const changes = diffEdits(d, fitEdit(d, f.edit), edit);
    if (!changes.length) return { status: "same", rev };
    const entry: HistoryEntry = { id: randomBytes(6).toString("hex"), at: new Date().toISOString(), changes, before: f.edit };
    if (f.broken) await setAside(fileName(d.id));
    await write(fileName(d.id), { edit, history: [entry, ...f.history].slice(0, HISTORY_KEEP) } satisfies PageFile);
    return { status: "saved", changes, rev: entry.id };
  });
}

/** Правки статей: { slug → правка } — одним чтением папки, статей больше сотни, а правленых единицы */
export async function articleEdits(): Promise<Map<string, PageEdit>> {
  const files = (await listDataDir("texts/stati")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
  const out = new Map<string, PageEdit>();
  const s = slot();
  if (s.id?.startsWith("stati/") && !files.includes(s.id.slice(6))) files.push(s.id.slice(6));
  await Promise.all(files.map(async (f) => { const e = await pageEdit(`stati/${f}`); if (Object.keys(e.texts).length) out.set(f, e); }));
  return out;
}

/** Какие страницы правились: id → когда */
export async function editedPages(): Promise<Record<string, string>> {
  const names = [
    ...(await listDataDir("texts")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)),
    ...(await listDataDir("texts/stati")).filter((f) => f.endsWith(".json")).map((f) => `stati/${f.slice(0, -5)}`),
  ];
  const out: Record<string, string> = {};
  for (const id of names) {
    const f = await readPageFile(id).catch(() => null);
    if (f && (Object.keys(f.edit.texts).length || f.edit.order || f.edit.hidden || f.edit.custom)) out[id] = f.history[0]?.at ?? "";
  }
  return out;
}

// ---------- черновики предпросмотра: в памяти процесса, час, не больше 30 ----------
const drafts = shared("texts.drafts", () => new Map<string, { id: string; edit: PageEdit; at: number }>());
export function putDraft(id: string, edit: PageEdit, token?: string): string {
  const now = Date.now();
  for (const [k, v] of drafts) if (now - v.at > 3600_000) drafts.delete(k);
  const key = token && drafts.get(token)?.id === id ? token : randomBytes(16).toString("hex");
  drafts.delete(key);
  drafts.set(key, { id, edit, at: now });
  while (drafts.size > 30) drafts.delete(drafts.keys().next().value as string);
  return key;
}
export const getDraft = (token: string, id: string) => { const d = drafts.get(token); return d?.id === id ? d.edit : null; };
