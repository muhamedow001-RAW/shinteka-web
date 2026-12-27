import { promises as fs } from "node:fs";
import path from "node:path";
import { tsPhotoSources } from "./catalog-source";
import { shared } from "./shared";

/**
 * Фото шин хранятся у нас: первый показ или обмен с Tires Sync скачивает файл в data/photos (PHOTO_DIR), дальше сервер
 * поставщика не нужен — раньше, когда он не отвечал, покупатель 7 секунд видел пустой квадрат.
 * Скачиваем только фото шин из каталога и только с хостов TS_API_URL / IMAGE_HOSTS: ручкой нельзя открыть чужой адрес.
 */
const MAX_BYTES = 5_000_000;
const TIMEOUT_MS = 6_000;
const RETRY_MS = 5 * 60_000; // источник не ответил — не ждём его при каждом показе
const KEEP_MS = 90 * 24 * 3600e3; // сколько хранить фото шины, ушедшей из каталога
const NAME = /^[\w-]{1,80}-[0-9a-f]{10}\.jpg$/;

const DIR = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.PHOTO_DIR || path.join(process.env.SHINTEKA_DATA_DIR || "data", "photos"));
const loading = shared("photos.loading", () => new Map<string, Promise<Buffer | null>>());
const failed = shared("photos.failed", () => new Map<string, number>());

/** Настоящий тип по первым байтам: подписи сервера и расширению не верим (SVG и HTML сюда не пройдут) */
export function imageType(b: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(4, 12) === "ftypavif") return "image/avif";
  return null;
}

/** Разрешён ли адрес: https и хост из TS_API_URL или IMAGE_HOSTS («https://a.ru, https://*.b.ru») */
export function allowedSource(url: string): boolean {
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== "https:" || u.port || u.username) return false;
  return [process.env.TS_API_URL ?? "", ...(process.env.IMAGE_HOSTS ?? "").split(/[\s,]+/)].some((h) => {
    const host = /^https:\/\/([\w.*-]+)/.exec(h)?.[1];
    return !!host && (host.startsWith("*.") ? u.hostname.endsWith(host.slice(1)) : u.hostname === host);
  });
}

async function download(url: string): Promise<Buffer | null> {
  // переадресация запрещена: она могла бы увести на неразрешённый адрес
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "error", cache: "no-store" });
  if (!res.ok || !res.body || Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) {
    await res.body?.cancel();
    return null;
  }
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const p of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += p.length;
    if (size > MAX_BYTES) return null;
    parts.push(p);
  }
  const buf = Buffer.concat(parts);
  return imageType(buf) ? buf : null;
}

async function fetchAndStore(name: string, url: string): Promise<Buffer | null> {
  const buf = await download(url).catch(() => null);
  if (!buf) {
    failed.set(name, Date.now());
    return null;
  }
  failed.delete(name);
  try {
    await fs.mkdir(DIR(), { recursive: true });
    const tmp = path.join(DIR(), `${name}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`);
    await fs.writeFile(tmp, buf);
    await fs.rename(tmp, path.join(DIR(), name));
  } catch { /* диск не дал записать — фото всё равно отдаём */ }
  return buf;
}

/** Фото по имени файла из адреса: с диска, иначе от источника; null — такого фото нет или источник не ответил */
export async function getPhoto(name: string): Promise<Buffer | null> {
  if (!NAME.test(name)) return null;
  const saved = await fs.readFile(path.join(DIR(), name)).catch(() => null);
  if (saved) return saved;
  const url = tsPhotoSources().get(name);
  if (!url || !allowedSource(url) || Date.now() - (failed.get(name) ?? 0) < RETRY_MS) return null;
  let p = loading.get(name);
  if (!p) {
    p = fetchAndStore(name, url).finally(() => loading.delete(name));
    loading.set(name, p);
  }
  return p;
}

/** После обмена: скачать недостающие фото заранее (по два сразу) и убрать давно ушедшие из каталога */
export async function warmPhotos(limit = 500, now = Date.now()): Promise<{ loaded: number; missing: number }> {
  const want = tsPhotoSources();
  const files = await fs.readdir(DIR()).catch(() => [] as string[]);
  const have = new Set(files);
  const queue = [...want.keys()].filter((n) => !have.has(n));
  const todo = queue.slice(0, limit);
  let loaded = 0;
  const misses = new Map<string, number>(); // по серверам: один лежит — с остальных всё равно скачиваем
  const hostOf = (n: string) => { try { return new URL(want.get(n)!).host; } catch { return ""; } };
  const worker = async () => {
    for (let n = todo.shift(); n; n = todo.shift()) {
      const host = hostOf(n);
      if ((misses.get(host) ?? 0) >= 5) continue; // источник лежит — не мучаем его всем списком
      if (await getPhoto(n)) { loaded++; misses.set(host, 0); } else misses.set(host, (misses.get(host) ?? 0) + 1);
    }
  };
  await Promise.all([worker(), worker()]);
  // каталог пуст — скорее сбой обмена, чем распродажа: ничего не удаляем
  if (want.size) {
    for (const f of files) {
      if (!NAME.test(f) || want.has(f)) continue;
      const st = await fs.stat(path.join(DIR(), f)).catch(() => null);
      if (st && now - st.mtimeMs > KEEP_MS) await fs.unlink(path.join(DIR(), f)).catch(() => {});
    }
  }
  return { loaded, missing: queue.length - loaded };
}
