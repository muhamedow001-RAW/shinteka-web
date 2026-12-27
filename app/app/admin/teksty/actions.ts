"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAdmin } from "@/lib/auth";
import { fitEdit, isStale, normalizeEdit, orphansOf, type EditErrors } from "@/lib/texts/edit";
import { defOf } from "@/lib/texts/find";
import { openPageFile, putDraft, revOf, savePageEdit } from "@/lib/texts/store";
import { EMPTY_EDIT, type HistoryEntry, type PageDef, type PageEdit } from "@/lib/texts/types";

export interface TextsResult { ok: boolean; message: string; errors?: EditErrors; edit?: PageEdit; rev?: string; history?: HistoryEntry[]; /** страницу успели изменить в другой вкладке: edit — что сохранено там */ conflict?: boolean }

// не redirect: он увёл бы со страницы вместе с набранным текстом
const OUT: TextsResult = { ok: false, message: "Вход закончился. Текст остался на экране: войдите в управление в новой вкладке и нажмите «Сохранить» ещё раз" };

const Id = z.string().min(1).max(200);
const Rev = z.string().max(40);

/** Введённое → поля страницы, какой она стала сейчас (подзаголовок статьи мог смениться, пока её правили) */
const fitInput = (def: PageDef, input: unknown): PageEdit => {
  const x = (input && typeof input === "object" ? input : {}) as PageEdit;
  return fitEdit(def, { ...x, texts: x.texts && typeof x.texts === "object" ? x.texts : {} });
};

async function store(def: PageDef, edit: PageEdit, rev: string, done: string): Promise<TextsResult> {
  const r = await savePageEdit(def, edit, rev);
  // тексты, телефоны и подвал — на всех страницах, поэтому сбрасываем кеш всего сайта
  if (r.status === "saved") revalidatePath("/", "layout");
  const f = await openPageFile(def.id), now = { edit: fitEdit(def, f.edit), rev: revOf(f), history: f.history };
  if (r.status === "conflict") return { ok: false, conflict: true, message: "Эту страницу уже изменили в другой вкладке. Ваши правки остались на экране: проверьте и сохраните ещё раз", ...now };
  return { ok: true, message: r.status === "saved" ? done : "Ничего не изменилось", ...now };
}

/** Сохранить все правки страницы разом */
export async function saveTexts(id: string, input: unknown, rev: string): Promise<TextsResult> {
  if (!(await isAdmin())) return OUT;
  if (!Id.safeParse(id).success || !Rev.safeParse(rev).success) return { ok: false, message: "Обновите страницу и попробуйте ещё раз" };
  const def = await defOf(id);
  if (!def) return { ok: false, message: "Страница не найдена" };
  const cur = fitEdit(def, (await openPageFile(id)).edit);
  const mine = fitInput(def, input);
  if (isStale(def, mine, cur)) return { ok: false, message: "Пока вы правили, исходный текст этой страницы обновили. Не сохранено, ваш текст на экране: скопируйте его, обновите страницу и внесите правку заново" };
  const { edit, errors } = normalizeEdit(def, mine, cur);
  if (Object.keys(errors).length) return { ok: false, message: "Не сохранено: исправьте отмеченные поля", errors };
  edit.texts = { ...orphansOf(def, cur), ...edit.texts };
  return store(def, edit, rev, "Сохранено — на сайте уже новый текст");
}

/** Вернуть вид до правки из истории; entry = "start" — исходные тексты */
export async function restoreTexts(id: string, entry: string, rev: string): Promise<TextsResult> {
  if (!(await isAdmin())) return OUT;
  if (!Id.safeParse(id).success || !Rev.safeParse(rev).success || !Rev.safeParse(entry).success) return { ok: false, message: "Обновите страницу и попробуйте ещё раз" };
  const def = await defOf(id);
  if (!def) return { ok: false, message: "Страница не найдена" };
  const before = entry === "start" ? EMPTY_EDIT : (await openPageFile(id)).history.find((h) => h.id === entry)?.before;
  if (!before) return { ok: false, message: "Этой записи в истории уже нет" };
  // страница могла измениться в коде: берём только то, что к ней подходит
  const was = fitEdit(def, before);
  const { edit, errors } = normalizeEdit(def, was);
  for (const k of Object.keys(errors)) delete edit.texts[k];
  edit.texts = { ...orphansOf(def, was), ...edit.texts };
  return store(def, edit, rev, "Вернули как было");
}

/** Черновик для предпросмотра: живёт в памяти сервера, на сайт не попадает */
export async function draftTexts(id: string, input: unknown, token?: string): Promise<string | null> {
  if (!(await isAdmin()) || !Id.safeParse(id).success) return null;
  const def = await defOf(id);
  if (!def) return null;
  const { edit, errors } = normalizeEdit(def, fitInput(def, input), fitEdit(def, (await openPageFile(id)).edit));
  for (const k of Object.keys(errors)) delete edit.texts[k]; // недописанная ссылка — пока прежний текст
  return putDraft(id, edit, typeof token === "string" ? token : undefined);
}
