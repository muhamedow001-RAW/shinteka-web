import "server-only";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { catalog, totalQty } from "./catalog";
import { articlePath } from "./content";
import { listPublished } from "./texts/articles";
import { SITE } from "./site";
import { landingPaths } from "@/app/sitemap";

/**
 * IndexNow: сайт сам сообщает Яндексу и Bing о новых, изменившихся и удалённых страницах — не ждём обхода робота.
 * Включается на боевом сервере: INDEXNOW=1 (на компьютере владельца выключено — страниц в интернете ещё нет).
 * Ключ публичный по правилам протокола: лежит в public/<ключ>.txt и доказывает, что адреса присылает владелец сайта.
 * Состояние — data/indexnow.json: адрес → отпечаток содержимого; отправляем только разницу.
 */
export const INDEXNOW_KEY = "a9781bffed94f33d913a84df2851889e";
const ENDPOINTS = ["https://yandex.com/indexnow", "https://api.indexnow.org/indexnow"];
const BATCH = 10_000; // предел протокола за один запрос
const file = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data", "indexnow.json");
export type State = Record<string, string>;

export const indexNowOn = () => process.env.INDEXNOW === "1" && process.env.SITE_CLOSED !== "1" && /^https:\/\/[^/]+$/.test(SITE.url) && !/localhost|127\.0\.0\.1/.test(SITE.url);

const mark = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 12);

/** Адреса, об изменениях которых стоит сообщать: статьи (дата правки), карточки (цена, наличие), посадочные (появилась / пропала) */
export async function currentState(): Promise<State> {
  const out: State = {};
  for (const a of await listPublished()) out[articlePath(a)] = mark(a.updatedAt ?? a.publishedAt ?? a.createdAt);
  for (const t of catalog()) out[`/shina/${t.slug}/`] = mark(`${t.price}|${totalQty(t) > 0}`);
  for (const p of landingPaths()) out[p] = "1";
  for (const p of ["/", "/shinomontazh/", "/shinomontazh/ceny/", "/tochki/", "/dostavka/", "/o-nas/", "/brendy/"]) out[p] = "1";
  return out;
}

export const changedPaths = (prev: State, next: State) => [...new Set([...Object.keys(next), ...Object.keys(prev)])].filter((p) => prev[p] !== next[p]);

function readState(): State {
  try { return JSON.parse(fs.readFileSync(file(), "utf8")) as State; } catch { return {}; }
}
function writeState(s: State) {
  const tmp = `${file()}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(s), "utf8");
  fs.renameSync(tmp, file());
}

/** Отправить разницу. Состояние сохраняем, только если адреса приняла хотя бы одна система, — иначе повторим в следующий раз. */
export async function pushIndexNow(send: typeof fetch = fetch): Promise<{ sent: number; ok: boolean }> {
  const next = await currentState();
  const paths = changedPaths(readState(), next);
  if (!paths.length) return { sent: 0, ok: true };
  let ok = true;
  for (let i = 0; i < paths.length; i += BATCH) {
    const body = JSON.stringify({ host: new URL(SITE.url).host, key: INDEXNOW_KEY, keyLocation: `${SITE.url}/${INDEXNOW_KEY}.txt`, urlList: paths.slice(i, i + BATCH).map((p) => SITE.url + p) });
    const res = await Promise.all(ENDPOINTS.map((u) => send(u, { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body, signal: AbortSignal.timeout(15_000) }).then((r) => r.status === 200 || r.status === 202, () => false)));
    ok &&= res.some(Boolean);
  }
  if (ok) writeState(next);
  return { sent: paths.length, ok };
}

let started = false;
export function startIndexNow() {
  if (started || !indexNowOn()) return;
  started = true;
  const tick = () => void pushIndexNow().then((r) => { if (!r.ok) console.warn("indexnow: адреса не приняты, повторим"); }, () => console.warn("indexnow: ошибка, повторим"));
  setTimeout(tick, 60_000).unref?.();
  setInterval(tick, 30 * 60_000).unref?.();
}
