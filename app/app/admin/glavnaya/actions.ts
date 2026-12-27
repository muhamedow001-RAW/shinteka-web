"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { saveSeasonMode, saveSections } from "@/lib/store";
import { normalizeSections } from "@/lib/sections";
import { isSeasonMode } from "@/lib/season";

/** Сезон главной: авто по дате / зима / лето / без сезона */
export async function saveSeason(_: { ok: boolean; message: string }, fd: FormData): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  const mode = fd.get("mode");
  if (!isSeasonMode(mode)) return { ok: false, message: "Выберите вариант" };
  await saveSeasonMode(mode);
  revalidatePath("/");
  return { ok: true, message: "Сохранено" };
}

/** Версия витрины (1 / 2) и ряд разделов: расписание по сезонам или свой порядок, скрытые плитки, «Распродажа» */
export async function saveSectionsCfg(input: unknown): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  const { data, error } = normalizeSections(input);
  if (error) return { ok: false, message: error };
  await saveSections(data);
  revalidatePath("/", "layout"); // шапка и плитки — на всех страницах
  return { ok: true, message: data.version === 2 ? "Сохранено — на сайте версия 2" : "Сохранено — на сайте версия 1" };
}
