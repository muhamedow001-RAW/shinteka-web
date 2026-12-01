"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { normalizeLegal, type Legal, type LegalErrors } from "@/lib/legal";
import { saveLegal } from "@/lib/store";

export type LegalState = { ok: boolean; message: string; errors?: LegalErrors; values?: Legal; n?: number };

export async function saveLegalForm(_: LegalState, fd: FormData): Promise<LegalState> {
  await requireAdmin();
  const { data, errors } = normalizeLegal(Object.fromEntries(fd.entries()));
  const n = Date.now();
  if (Object.keys(errors).length) return { ok: false, message: "Проверьте поля, отмеченные красным", errors, values: data, n };
  await saveLegal(data);
  revalidatePath("/politika/");
  revalidatePath("/soglasie/");
  return { ok: true, message: "Сохранено — реквизиты в политике и согласии обновлены", values: data, n };
}
