import { getPhoto, imageType } from "@/lib/photos";

// Фото шины со своего адреса (lib/photos.ts). Имя меняется вместе с фото, поэтому кеш долгий.
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const buf = await getPhoto((await params).file);
  if (!buf) return new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
  return new Response(new Uint8Array(buf), {
    headers: { "content-type": imageType(buf) ?? "application/octet-stream", "content-length": String(buf.length), "cache-control": "public, max-age=2592000, immutable" },
  });
}
