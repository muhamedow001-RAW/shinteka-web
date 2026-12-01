"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { normalizeHome } from "@/lib/home";
import { saveHome } from "@/lib/store";

/** Порядок, видимость и тексты блоков главной */
export async function saveHomeBlocks(input: unknown): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  const blocks = normalizeHome(input);
  if (!blocks) return { ok: false, message: "Не удалось сохранить — обновите страницу и попробуйте снова" };
  await saveHome(blocks);
  revalidatePath("/");
  return { ok: true, message: "Сохранено — главная обновлена" };
}
