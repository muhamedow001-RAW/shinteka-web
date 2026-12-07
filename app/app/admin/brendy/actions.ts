"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { allBrands as brandsInStock } from "@/lib/catalog";
import { normalizeBrandTexts } from "@/lib/brands";
import { saveBrandTexts } from "@/lib/store";

export async function saveBrands(input: unknown): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  const t = normalizeBrandTexts(input, brandsInStock().map((b) => b.slug));
  if (!t) return { ok: false, message: "Не удалось сохранить — обновите страницу" };
  await saveBrandTexts(t);
  revalidatePath("/", "layout");
  return { ok: true, message: "Сохранено — страницы брендов обновлены" };
}
