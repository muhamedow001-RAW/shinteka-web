"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { normalizeHome } from "@/lib/home";
import { saveHome, saveSeasonMode } from "@/lib/store";
import { isSeasonMode } from "@/lib/season";

/** Порядок, видимость и тексты блоков главной */
export async function saveHomeBlocks(input: unknown): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  const blocks = normalizeHome(input);
  if (!blocks) return { ok: false, message: "Не удалось сохранить — обновите страницу и попробуйте снова" };
  await saveHome(blocks);
  revalidatePath("/");
  return { ok: true, message: "Сохранено — главная обновлена" };
}

/** Сезон главной: авто по дате / зима / лето / без сезона */
export async function saveSeason(_: { ok: boolean; message: string }, fd: FormData): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  const mode = fd.get("mode");
  if (!isSeasonMode(mode)) return { ok: false, message: "Выберите вариант" };
  await saveSeasonMode(mode);
  revalidatePath("/");
  return { ok: true, message: "Сохранено" };
}
