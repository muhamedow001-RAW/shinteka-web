import { isAdmin } from "@/lib/auth";
import { renderArt } from "@/lib/post-image";
import { readPosted, socialData, socialQueue } from "@/lib/social";

/** Картинка к посту из очереди — та же, что уйдёт в канал; только для администратора */
export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response("Нет доступа", { status: 403 });
  const q = new URL(req.url).searchParams, id = q.get("id"), n = Number(q.get("n") ?? 0);
  const post = socialQueue(await socialData(), await readPosted(), "telegram", new Date(), 7).find((p) => p.id === id);
  const art = post?.arts?.[n];
  if (!art) return new Response("Такого поста в очереди нет", { status: 404 });
  return new Response(new Uint8Array(await renderArt(art)), { headers: { "content-type": "image/png", "cache-control": "private, max-age=600" } });
}
