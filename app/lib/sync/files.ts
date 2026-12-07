import "server-only";
import { promises as fs } from "fs";
import path from "path";

// JSON-файлы синхронизации в app/data/ (как lib/store.ts). На запуске заменится базой (docs/integration-tires-sync.md, 5.2 п.1).
export const DATA_DIR = path.resolve(process.cwd(), process.env.SHINTEKA_DATA_DIR || "data");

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
let chain: Promise<unknown> = Promise.resolve();
export function writeJson<T>(name: string, data: T): Promise<void> {
  const run = chain.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const file = path.join(DATA_DIR, name);
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data), "utf8");
    await fs.rename(tmp, file);
  });
  chain = run.catch(() => undefined);
  return run;
}

// Блокировки по имени: читаем-меняем-пишем без гонок внутри процесса (один сервер Next).
const locks = new Map<string, Promise<unknown>>();
export function withLock<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(name) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  locks.set(
    name,
    run.catch(() => undefined),
  );
  return run;
}

/** Изменить JSON-файл под блокировкой */
export function updateJson<T>(name: string, fallback: T, fn: (cur: T) => T | Promise<T>): Promise<T> {
  return withLock(name, async () => {
    const next = await fn(await readJson<T>(name, fallback));
    await writeJson(name, next);
    return next;
  });
}
