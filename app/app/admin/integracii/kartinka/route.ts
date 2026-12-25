import { isAdmin } from "@/lib/auth";
import { renderArt } from "@/lib/post-image";
import { readPosted, socialData, socialQueue } from "@/lib/social";

/** Картинка к посту из очереди — та же, что уйдёт в канал; только для администратора */
export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response("Нет доступа", { status: 403 });
  const id = new URL(req.url).searchParams.get("id");
  const post = socialQueue(await socialData(), await readPosted(), "telegram", new Date(), 7).find((p) => p.id === id);
  if (!post?.art) return new Response("Такого поста в очереди нет", { status: 404 });
  return new Response(new Uint8Array(await renderArt(post.art)), { headers: { "content-type": "image/png", "cache-control": "private, max-age=600" } });
}
