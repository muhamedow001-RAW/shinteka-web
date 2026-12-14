import { revalidatePath } from "next/cache";
import { REVALIDATE_HEADER, revalidateToken } from "@/lib/sync/site-revalidate";
import { safeEqualSecret } from "@/lib/tires-sync/signature";

// Внутренняя ручка: фоновый обмен с TS после изменений каталога сбрасывает кеш страниц витрины.
// Вызывается только самим сервером (lib/sync/site-revalidate.ts), токен — на процесс или REVALIDATE_SECRET.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const given = (req.headers.get(REVALIDATE_HEADER) ?? "").trim();
  if (!given || !safeEqualSecret(given, revalidateToken())) return Response.json({ ok: false }, { status: 401 });
  revalidatePath("/", "layout");
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
