import "server-only";
import { promises as fs } from "fs";
import { randomBytes } from "crypto";
import path from "path";
import { writeDurable } from "./durable";
import { shared } from "./shared";
import type { Booking, Order, Point } from "./types";
import { SEED_PRICES, type Prices } from "./prices";
import { SEED_DELIVERY, type Delivery } from "./delivery";
import { SEED_BRANDS, type BrandTexts } from "./brands";
import { EMPTY_LEGAL, type Legal } from "./legal";
import { DEFAULT_SECTIONS, normalizeSections, type SectionsCfg } from "./sections";
import type { PartnerLead } from "./partners";
import type { CallbackRequest } from "./callbacks";
import { isSeasonMode, type SeasonMode } from "./season";
import { EMPTY_INTEGRATIONS, type Integrations } from "./integrations";

// Прототип: хранение в JSON-файлах app/data/*.json. На запуске — база (Postgres) + синхронизация с Tires Sync.
// SHINTEKA_DATA_DIR — своя папка данных для e2e, чтобы тесты не стирали рабочие данные сайта
const DIR = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data");

const SEED_POINTS: Point[] = [
  {
    id: "yunona",
    slug: "yunona",
    name: "Юнона",
    address: "Санкт-Петербург, ул. Маршала Казакова, 35А",
    lat: 59.8634,
    lng: 30.2075,
    phone: "+7 (981) 925-22-15",
    hours: "Ежедневно 9:00–20:00",
    posts: 2,
    active: true,
    note: "",
  },
  {
    id: "rustaveli",
    slug: "rustaveli",
    name: "Руставели",
    address: "Санкт-Петербург, ул. Руставели, 5 к9",
    lat: 60.0049,
    lng: 30.4357,
    phone: "+7 (911) 128-10-22",
    hours: "Ежедневно 9:00–20:00",
    posts: 2,
    active: true,
    note: "Координаты по улице (примерно) — уточнить кликом по карте",
  },
  {
    id: "yanino",
    slug: "yanino",
    name: "Янино",
    address: "Ленинградская обл., Янино-1, ул. Шоссейная, 60",
    lat: 59.9464,
    lng: 30.5697,
    phone: "+7 (921) 364-25-41",
    hours: "Ежедневно 9:00–20:00",
    posts: 1,
    active: true,
    note: "Координаты по улице (примерно) — уточнить кликом по карте",
  },
];

async function read<T>(name: string, seed: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(path.join(DIR, name), "utf8")) as T;
  } catch (e) {
    // сидом заполняем только отсутствующий файл; битый JSON не затираем — пусть ошибка будет видна
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    await seedFile(name, seed);
    return seed;
  }
}

/** Файл, которого может не быть: возвращает null и ничего не создаёт */
export async function readIfExists<T>(name: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(path.join(DIR, name), "utf8")) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

/** Копия повреждённого файла рядом — перед тем как записать поверх него новый */
export const setAside = (name: string) => fs.copyFile(path.join(DIR, name), path.join(DIR, `${name}.broken-${Date.now()}`)).catch((e: NodeJS.ErrnoException) => { if (e.code !== "ENOENT") throw e; });

/** Имена файлов в папке данных; папки нет — пусто */
export const listDataDir = (dir: string) => fs.readdir(path.join(DIR, dir)).catch(() => [] as string[]);

/**
 * Первичное создание файла сидом. При сборке воркеры next build делают это одновременно,
 * а rename поверх файла, который в этот же момент заменяет другой процесс, на Windows даёт EPERM.
 * link атомарно создаёт файл целиком и только если его ещё нет; EEXIST = соседний процесс успел — оставляем его.
 */
async function seedFile<T>(name: string, data: T) {
  await fs.mkdir(DIR, { recursive: true });
  const file = path.join(DIR, name);
  const tmp = `${file}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  try {
    await fs.link(tmp, file);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  } finally {
    await fs.unlink(tmp).catch(() => {});
  }
}

// ---------- Бэкапы настроек ----------
// Перед каждой записью настроек из админки прежняя версия файла кладётся в data/backups/<файл>/<время>.json
// (последние BACKUP_KEEP версий) — в админке есть «Откатить». Заказы и заявки сюда не входят: их пишет сайт, а не владелец.
export const BACKUP_FILES = ["prices.json", "delivery.json", "integrations.json", "legal.json", "brands.json", "season.json", "points.json", "sections.json"] as const;
export type BackupFile = (typeof BACKUP_FILES)[number];
export const BACKUP_KEEP = 10;
const BACKUP_ID = /^\d{8}T\d{9}Z(-\d+)?$/; // 20261207T141516123Z — только такие имена, никаких путей
export const isBackupFile = (n: string): n is BackupFile => (BACKUP_FILES as readonly string[]).includes(n);
const backupDir = (name: BackupFile) => path.join(DIR, "backups", name.replace(/\.json$/, ""));
const backupId = (d = new Date()) => d.toISOString().replace(/[-:.]/g, "");
/** id бэкапа → время (ISO) */
export const backupTime = (id: string) => id.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(\d{3})Z.*$/, "$1-$2-$3T$4:$5:$6.$7Z");

async function backupBeforeWrite(name: string, next: string) {
  if (!isBackupFile(name)) return;
  let cur: string;
  try {
    cur = await fs.readFile(path.join(DIR, name), "utf8");
  } catch {
    return; // файла ещё нет — откатывать не к чему
  }
  if (cur === next) return; // ничего не поменялось — не плодим одинаковые версии
  const dir = backupDir(name);
  await fs.mkdir(dir, { recursive: true });
  let id = backupId();
  for (let i = 1; await fs.access(path.join(dir, `${id}.json`)).then(() => true, () => false); i++) id = `${backupId()}-${i}`;
  await fs.writeFile(path.join(dir, `${id}.json`), cur, "utf8");
  const all = (await fs.readdir(dir)).filter((f) => BACKUP_ID.test(f.replace(/\.json$/, ""))).sort();
  for (const old of all.slice(0, Math.max(0, all.length - BACKUP_KEEP))) await fs.unlink(path.join(dir, old)).catch(() => {});
}

/** Заказы: раз в сутки копия файла в data/backups/orders/ГГГГ-ММ-ДД.json, храним 14 — если файл испортится, потеря не больше дня */
async function dailyOrdersCopy() {
  const dir = path.join(DIR, "backups", "orders");
  const copy = path.join(dir, `${new Date().toISOString().slice(0, 10)}.json`);
  try {
    const cur = await fs.readFile(path.join(DIR, "orders.json"), "utf8");
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(copy, cur, { encoding: "utf8", flag: "wx" }); // копия за сегодня уже есть — EEXIST
    const all = (await fs.readdir(dir)).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    for (const old of all.slice(0, Math.max(0, all.length - 14))) await fs.unlink(path.join(dir, old)).catch(() => {});
  } catch {} // копия не должна мешать приёму заказа
}

/** Версии файла, новые сверху */
export async function listBackups(name: BackupFile): Promise<{ id: string; at: string }[]> {
  try {
    const files = await fs.readdir(backupDir(name));
    return files.map((f) => f.replace(/\.json$/, "")).filter((id) => BACKUP_ID.test(id)).sort().reverse().map((id) => ({ id, at: backupTime(id) }));
  } catch {
    return [];
  }
}

export async function readBackup<T>(name: BackupFile, id: string): Promise<T | null> {
  if (!BACKUP_ID.test(id)) return null;
  try {
    return JSON.parse(await fs.readFile(path.join(backupDir(name), `${id}.json`), "utf8")) as T;
  } catch {
    return null;
  }
}

/** Вернуть версию. Текущая при этом тоже уходит в бэкапы — откат можно отменить. */
export async function restoreBackup(name: BackupFile, id: string): Promise<boolean> {
  const data = await readBackup<unknown>(name, id);
  if (data === null) return false;
  await write(name, data);
  return true;
}

const queue = shared("store.queue", () => ({ chain: Promise.resolve() as Promise<unknown>, tx: Promise.resolve() as Promise<unknown> }));
export async function write<T>(name: string, data: T) {
  // последовательная запись, чтобы два запроса не затёрли друг друга
  const run = queue.chain.catch(() => {}).then(async () => {
    const file = path.join(DIR, name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const json = JSON.stringify(data, null, 2);
    await backupBeforeWrite(name, json);
    if (name === "orders.json") await dailyOrdersCopy();
    // имя tmp уникально: при сборке несколько процессов одновременно сидят один и тот же файл
    const tmp = `${file}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
    await writeDurable(tmp, json);
    await fs.rename(tmp, file);
  });
  queue.chain = run;
  await run;
}

export const getPoints = () => read<Point[]>("points.json", SEED_POINTS);
export const getActivePoints = async () => (await getPoints()).filter((p) => p.active);
export const getPoint = async (slug: string) => (await getPoints()).find((p) => p.slug === slug);
export const savePoints = (p: Point[]) => write("points.json", p);

export const getPrices = () => read<Prices>("prices.json", SEED_PRICES);
export const savePrices = (p: Prices) => write("prices.json", p);
/** Прайс, по которому проверены суммы в статьях (lib/article-prices.ts); кнопка «Проверил» в «Ценах» ставит сюда нынешний */
export const getCheckedPrices = () => readIfExists<Prices>("prices-checked.json").then((p) => p ?? SEED_PRICES);
export const saveCheckedPrices = (p: Prices) => write("prices-checked.json", p);
export const getDelivery = () => read<Delivery>("delivery.json", SEED_DELIVERY);
export const saveDelivery = (d: Delivery) => write("delivery.json", d);
/** Сохранённое в админке важнее описаний по умолчанию; новые бренды из SEED_BRANDS подхватываются сами */
export const getBrandTexts = async (): Promise<BrandTexts> => ({ ...SEED_BRANDS, ...(await read<BrandTexts>("brands.json", {})) });
export const saveBrandTexts = (b: BrandTexts) => write("brands.json", b);
export const getIntegrations = async (): Promise<Integrations> => ({ ...EMPTY_INTEGRATIONS, ...(await read<Partial<Integrations>>("integrations.json", {})) });
export const saveIntegrations = (i: Integrations) => write("integrations.json", i);
export const getSeasonMode = async (): Promise<SeasonMode> => { const m = (await read<{ mode?: string }>("season.json", {})).mode; return isSeasonMode(m) ? m : "auto"; };
export const saveSeasonMode = (mode: SeasonMode) => write("season.json", { mode });
export const getSections = async (): Promise<SectionsCfg> => normalizeSections(await read<unknown>("sections.json", DEFAULT_SECTIONS)).data;
export const saveSections = (c: SectionsCfg) => write("sections.json", c);
export const getLegal = async (): Promise<Legal> => ({ ...EMPTY_LEGAL, ...(await read<Partial<Legal>>("legal.json", {})) });
export const saveLegal = (l: Legal) => write("legal.json", l);

export const getBookings = () => read<Booking[]>("bookings.json", []);
export const saveBookings = (b: Booking[]) => write("bookings.json", b);

export const getOrders = () => read<Order[]>("orders.json", []);
export const getLeads = () => read<PartnerLead[]>("partners.json", []);
export const saveLeads = (l: PartnerLead[]) => write("partners.json", l);
export const saveOrders = (o: Order[]) => write("orders.json", o);
export const getCallbacks = () => read<CallbackRequest[]>("callbacks.json", []);
export const saveCallbacks = (c: CallbackRequest[]) => write("callbacks.json", c);

/** Номер заказа/записи: префикс + 10 символов из криптослучайных байт (без 0/O/1/I для диктовки по телефону) */
const ALPH = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const newId = (prefix: string) => prefix + Array.from(randomBytes(10), (b) => ALPH[b % 32]).join("");

/** Транзакция «прочитал → проверил → записал»: все такие операции идут строго по очереди (в одном процессе).
 *  На запуске с базой — заменить на транзакцию БД. */
export function transaction<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.tx.then(fn, fn);
  queue.tx = run.catch(() => {});
  return run;
}

/** Слоты записи: каждый час 9:00–20:00, занятость = число записей на слот ≥ постов точки */
export const SLOT_TIMES = Array.from({ length: 12 }, (_, i) => `${String(9 + i).padStart(2, "0")}:00`);

export async function busySlots(pointId: string, date: string): Promise<string[]> {
  const point = (await getPoints()).find((p) => p.id === pointId);
  const posts = point?.posts ?? 1;
  const list = (await getBookings()).filter((b) => b.pointId === pointId && b.date === date && b.status !== "cancelled");
  return SLOT_TIMES.filter((t) => list.filter((b) => b.time === t).length >= posts);
}

/** Дни записи и текущий час — по московскому времени (точки в СПб), считаем на сервере */
export function bookingDays(n = 14): { days: string[]; nowHour: number } {
  const msk = new Date(Date.now() + 3 * 3600e3);
  const days = Array.from({ length: n }, (_, i) => new Date(msk.getTime() + i * 864e5).toISOString().slice(0, 10));
  return { days, nowHour: msk.getUTCHours() };
}
