"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { SLUG_RE, approveArticle, getArticle, setAutopublish, setStatus } from "@/lib/content";
import { clean } from "@/lib/security";

// Серверные действия админки статей. Вход в /admin закрывает proxy.ts, но каждое действие
// ещё раз проверяет права (requireAdmin) — server action можно вызвать и в обход страницы.

const Slug = z.string().min(1).max(120).regex(SLUG_RE);
const back = (slug: string, msg: string) => `/admin/stati/${slug}/?msg=${encodeURIComponent(msg)}`;

async function slugFrom(fd: FormData): Promise<string> {
  const p = Slug.safeParse(fd.get("slug"));
  if (!p.success) redirect(`/admin/stati/?msg=${encodeURIComponent("Некорректная статья")}`);
  if (!(await getArticle(p.data))) redirect(`/admin/stati/?msg=${encodeURIComponent("Статья не найдена")}`);
  return p.data;
}

export async function approveAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const slug = await slugFrom(fd);
  await approveArticle(slug, "Одобрено в админке");
  revalidatePath("/", "layout"); // советы, вопросы, блог, sitemap
  redirect(back(slug, "Опубликовано"));
}

const RejectSchema = z.object({ note: z.string().trim().min(3, "Напишите причину — агент учтёт её").max(1000) });

export async function rejectAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const slug = await slugFrom(fd);
  const p = RejectSchema.safeParse({ note: fd.get("note") ?? "" });
  if (!p.success) redirect(back(slug, p.error.issues[0]?.message ?? "Проверьте комментарий"));
  await setStatus(slug, "rejected", clean(p.data.note, 1000));
  revalidatePath("/", "layout"); // советы, вопросы, блог, sitemap
  redirect(back(slug, "Отклонено"));
}

export async function unpublishAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const slug = await slugFrom(fd);
  await setStatus(slug, "draft", "Снято с публикации в админке");
  revalidatePath("/", "layout"); // советы, вопросы, блог, sitemap
  redirect(back(slug, "Снято с публикации — статья в черновиках"));
}

const AutoSchema = z.object({ on: z.enum(["1", "0"]) });

export async function autopublishAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const p = AutoSchema.safeParse({ on: fd.get("on") });
  if (!p.success) redirect("/admin/stati/");
  let msg: string;
  try {
    const s = await setAutopublish(p.data.on === "1");
    msg = s.autopublish ? "Автопубликация включена" : "Автопубликация выключена";
  } catch (e) {
    msg = e instanceof Error ? e.message : "Не удалось изменить настройку";
  }
  redirect(`/admin/stati/?msg=${encodeURIComponent(msg)}`);
}

/** Опубликовать из списка одним кликом — только черновик, прошедший все автопроверки */
export async function approveQuick(slug: string): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  const p = Slug.safeParse(slug);
  const a = p.success ? await getArticle(p.data) : null;
  if (!a) return { ok: false, message: "Статья не найдена — обновите страницу" };
  if (a.status === "published") return { ok: true, message: "Уже опубликована" };
  if (a.checks.some((c) => !c.ok)) return { ok: false, message: "Есть непройденные проверки — откройте статью и прочитайте замечания" };
  await approveArticle(a.slug, "Одобрено в админке (из списка)");
  revalidatePath("/", "layout");
  return { ok: true, message: `Опубликовано: «${a.h1.slice(0, 80)}»` };
}
