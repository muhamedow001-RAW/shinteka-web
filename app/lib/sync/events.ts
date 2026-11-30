import "server-only";
import { LIMITS } from "../tires-sync/contract";
import { FILES, readJson, updateJson } from "./files";

// Журнал обмена с TS (последние 1000 записей) и список принятых id событий (7 дней) для дедупликации.

export interface JournalEntry {
  at: string;
  kind: "webhook" | "sync" | "outbox" | "order" | "error";
  /** тип события / операции: catalog.changed, fullSync, order.create… */
  type: string;
  ref?: string;
  result: string;
  detail?: string;
}

const JOURNAL_MAX = 1000;

export function journal(e: Omit<JournalEntry, "at">): Promise<void> {
  const entry: JournalEntry = { at: new Date().toISOString(), ...e, detail: e.detail?.slice(0, 500) };
  return updateJson<JournalEntry[]>(FILES.events, [], (cur) => {
    cur.push(entry);
    return cur.length > JOURNAL_MAX ? cur.slice(-JOURNAL_MAX) : cur;
  }).then(
    () => undefined,
    () => undefined, // журнал не должен ронять основную работу
  );
}

export const getJournal = () => readJson<JournalEntry[]>(FILES.events, []);

// ---------- Дедупликация событий ----------

export type SeenStatus = "received" | "applied" | "ignored" | "error";
type Seen = Record<string, { at: number; status: SeenStatus }>;
const KEEP_MS = LIMITS.eventIdKeepDays * 864e5;
const SEEN_MAX = 50_000;

/**
 * Отметить событие как принятое. Возвращает предыдущий статус (событие уже было) или null (новое).
 * Отметка ставится до ответа на вебхук — повтор того же id не применится второй раз.
 */
export async function markSeen(id: string): Promise<SeenStatus | null> {
  let prev: SeenStatus | null = null;
  const now = Date.now();
  await updateJson<Seen>(FILES.seen, {}, (cur) => {
    prev = cur[id]?.status ?? null;
    if (!prev) cur[id] = { at: now, status: "received" };
    const keys = Object.keys(cur);
    if (keys.length > SEEN_MAX || Math.random() < 0.05) {
      for (const k of keys) if (now - cur[k].at > KEEP_MS) delete cur[k];
    }
    return cur;
  });
  return prev;
}

export function setSeen(id: string, status: SeenStatus): Promise<void> {
  return updateJson<Seen>(FILES.seen, {}, (cur) => {
    cur[id] = { at: cur[id]?.at ?? Date.now(), status };
    return cur;
  }).then(() => undefined);
}
