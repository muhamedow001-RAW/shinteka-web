import "server-only";
import { randomBytes } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { writeDurable } from "../durable";
import { shared } from "../shared";

// JSON-файлы синхронизации в app/data/ (как lib/store.ts). На запуске заменится базой (docs/integration-tires-sync.md, 5.2 п.1).
export const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data");

export const FILES = {
  catalog: "ts-catalog.json",
  points: "ts-points.json",
  orders: "ts-orders.json",
  bookings: "ts-bookings.json",
  outbox: "ts-outbox.json",
  events: "ts-events.json",
  seen: "ts-seen.json",
  state: "ts-state.json",
} as const;

export async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(path.join(DATA_DIR, name), "utf8")) as T;
  } catch {
    return fallback;
  }
}

// Одна очередь записи на процесс: две операции не затрут файл; запись атомарная (tmp → rename).
const queue = shared("sync.queue", () => ({ chain: Promise.resolve() as Promise<unknown>, locks: new Map<string, Promise<unknown>>() }));
export function writeJson<T>(name: string, data: T): Promise<void> {
  const run = queue.chain.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const file = path.join(DATA_DIR, name);
    const tmp = `${file}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
    await writeDurable(tmp, JSON.stringify(data));
    await fs.rename(tmp, file);
  });
  queue.chain = run.catch(() => undefined);
  return run;
}

// Блокировки по имени: читаем-меняем-пишем без гонок внутри процесса (один сервер Next).
export function withLock<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const { locks } = queue;
  const prev = locks.get(name) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  locks.set(
    name,
    run.catch(() => undefined),
  );
  return run;
}

/**
 * Чтение перед записью. Файла нет — начинаем с пустого. Файл испорчен (обрыв питания, диск) — сначала откладываем копию
 * рядом (*.broken-<время>), иначе неотправленные заказы исчезли бы молча. Не читается по другой причине — ошибка, не затираем.
 */
async function readForUpdate<T>(name: string, fallback: T): Promise<T> {
  const file = path.join(DATA_DIR, name);
  let raw: string;
  try {
    raw = await fs.readFile(file, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw e;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    const copy = `${name}.broken-${Date.now()}`;
    await fs.copyFile(file, path.join(DATA_DIR, copy));
    console.error(`data: файл ${name} испорчен, копия — ${copy}`);
    return fallback;
  }
}

/** Изменить JSON-файл под блокировкой */
export function updateJson<T>(name: string, fallback: T, fn: (cur: T) => T | Promise<T>): Promise<T> {
  return withLock(name, async () => {
    const next = await fn(await readForUpdate<T>(name, fallback));
    await writeJson(name, next);
    return next;
  });
}
