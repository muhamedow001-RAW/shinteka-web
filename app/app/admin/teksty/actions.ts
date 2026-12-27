"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAdmin, requireAdmin } from "@/lib/auth";
import { normalizeEdit, type EditErrors } from "@/lib/texts/edit";
import { defOf } from "@/lib/texts/find";
import { putDraft, readPageFile, revOf, savePageEdit } from "@/lib/texts/store";
import { EMPTY_EDIT, type HistoryEntry, type PageDef, type PageEdit } from "@/lib/texts/types";

export interface TextsResult { ok: boolean; message: string; errors?: EditErrors; edit?: PageEdit; rev?: string; history?: HistoryEntry[] }

const Id = z.string().min(1).max(200);
const Rev = z.string().max(40);

async function store(def: PageDef, edit: PageEdit, rev: string, done: string): Promise<TextsResult> {
  const r = await savePageEdit(def, edit, rev);
  if (r.status === "conflict") return { ok: false, message: "Эту страницу уже изменили в другой вкладке. Скопируйте свой текст, обновите страницу и внесите правку ещё раз" };
  // тексты, телефоны и подвал — на всех страницах, поэтому сбрасываем кеш всего сайта
  if (r.status === "saved") revalidatePath("/", "layout");
  const f = await readPageFile(def.id);
  return { ok: true, message: r.status === "saved" ? done : "Ничего не изменилось", edit: f.edit, rev: revOf(f), history: f.history };
}

/** Сохранить все правки страницы разом */
export async function saveTexts(id: string, input: unknown, rev: string): Promise<TextsResult> {
  await requireAdmin();
  if (!Id.safeParse(id).success || !Rev.safeParse(rev).success) return { ok: false, message: "Обновите страницу и попробуйте ещё раз" };
  const def = await defOf(id);
  if (!def) return { ok: false, message: "Страница не найдена" };
  const { edit, errors } = normalizeEdit(def, input);
  if (Object.keys(errors).length) return { ok: false, message: "Не сохранено: исправьте отмеченные поля", errors };
  return store(def, edit, rev, "Сохранено — на сайте уже новый текст");
}

/** Вернуть вид до правки из истории; entry = "start" — исходные тексты */
export async function restoreTexts(id: string, entry: string, rev: string): Promise<TextsResult> {
  await requireAdmin();
  if (!Id.safeParse(id).success || !Rev.safeParse(rev).success || !Rev.safeParse(entry).success) return { ok: false, message: "Обновите страницу и попробуйте ещё раз" };
  const def = await defOf(id);
  if (!def) return { ok: false, message: "Страница не найдена" };
  const before = entry === "start" ? EMPTY_EDIT : (await readPageFile(id)).history.find((h) => h.id === entry)?.before;
  if (!before) return { ok: false, message: "Этой записи в истории уже нет" };
  // страница могла измениться в коде: берём только то, что к ней подходит
  const { edit, errors } = normalizeEdit(def, before);
  for (const k of Object.keys(errors)) delete edit.texts[k];
  return store(def, edit, rev, "Вернули как было");
}

/** Черновик для предпросмотра: живёт в памяти сервера, на сайт не попадает */
export async function draftTexts(id: string, input: unknown, token?: string): Promise<string | null> {
  if (!(await isAdmin()) || !Id.safeParse(id).success) return null;
  const def = await defOf(id);
  if (!def) return null;
  const { edit, errors } = normalizeEdit(def, input);
  for (const k of Object.keys(errors)) delete edit.texts[k]; // недописанная ссылка — пока прежний текст
  return putDraft(id, edit, typeof token === "string" ? token : undefined);
}
