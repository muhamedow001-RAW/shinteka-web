"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { normalizeIntegrations, type IntegrationErrors, type Integrations } from "@/lib/integrations";
import { saveIntegrations } from "@/lib/store";

/** values — что ввели: React сбрасывает форму после отправки, показываем введённое снова */
export type IntegrationState = { ok: boolean; message: string; errors?: IntegrationErrors; values?: Integrations; n?: number };

export async function saveIntegrationsForm(_: IntegrationState, fd: FormData): Promise<IntegrationState> {
  await requireAdmin();
  const { data, errors } = normalizeIntegrations(Object.fromEntries(fd.entries()));
  const n = Date.now();
  if (Object.keys(errors).length) return { ok: false, message: "Проверьте поля, отмеченные красным", errors, values: data, n };
  await saveIntegrations(data);
  revalidatePath("/", "layout");
  return { ok: true, message: "Сохранено — счётчики подключены на всех страницах", values: data, n };
}
