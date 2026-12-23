/**
 * Тело запроса с пределом размера: читаем потоком и обрываем на лишнем байте. Content-Length может отсутствовать
 * или врать (chunked), поэтому одного заголовка мало — иначе любой желающий забьёт память сервера.
 */
export async function readLimited(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) { await reader.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  return Buffer.concat(parts).toString("utf8");
}
