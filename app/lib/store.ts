import "server-only";
import { promises as fs } from "fs";
import { randomBytes } from "crypto";
import path from "path";
import type { Booking, Order, Point } from "./types";
import { SEED_PRICES, type Prices } from "./prices";
import { SEED_DELIVERY, type Delivery } from "./delivery";
import { SEED_HOME, type HomeBlock } from "./home";
import { SEED_BRANDS, type BrandTexts } from "./brands";
import { EMPTY_LEGAL, type Legal } from "./legal";
import type { PartnerLead } from "./partners";
import type { CallbackRequest } from "./callbacks";
import { isSeasonMode, type SeasonMode } from "./season";
import { EMPTY_INTEGRATIONS, type Integrations } from "./integrations";

// Прототип: хранение в JSON-файлах app/data/*.json. На запуске — база (Postgres) + синхронизация с Tires Sync.
// SHINTEKA_DATA_DIR — своя папка данных для e2e, чтобы тесты не стирали рабочие данные сайта
const DIR = path.join(process.cwd(), process.env.SHINTEKA_DATA_DIR || "data");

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

let chain: Promise<unknown> = Promise.resolve();
async function write<T>(name: string, data: T) {
  // последовательная запись, чтобы два запроса не затёрли друг друга
  chain = chain.catch(() => {}).then(async () => {
    await fs.mkdir(DIR, { recursive: true });
    const file = path.join(DIR, name);
    // имя tmp уникально: при сборке несколько процессов одновременно сидят один и тот же файл
    const tmp = `${file}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
    await fs.rename(tmp, file);
  });
  await chain;
}

export const getPoints = () => read<Point[]>("points.json", SEED_POINTS);
export const getActivePoints = async () => (await getPoints()).filter((p) => p.active);
export const getPoint = async (slug: string) => (await getPoints()).find((p) => p.slug === slug);
export const savePoints = (p: Point[]) => write("points.json", p);

export const getPrices = () => read<Prices>("prices.json", SEED_PRICES);
export const savePrices = (p: Prices) => write("prices.json", p);
export const getDelivery = () => read<Delivery>("delivery.json", SEED_DELIVERY);
export const saveDelivery = (d: Delivery) => write("delivery.json", d);
export const getHome = () => read<HomeBlock[]>("home.json", SEED_HOME);
export const saveHome = (b: HomeBlock[]) => write("home.json", b);
/** Сохранённое в админке важнее описаний по умолчанию; новые бренды из SEED_BRANDS подхватываются сами */
export const getBrandTexts = async (): Promise<BrandTexts> => ({ ...SEED_BRANDS, ...(await read<BrandTexts>("brands.json", {})) });
export const saveBrandTexts = (b: BrandTexts) => write("brands.json", b);
export const getIntegrations = async (): Promise<Integrations> => ({ ...EMPTY_INTEGRATIONS, ...(await read<Partial<Integrations>>("integrations.json", {})) });
export const saveIntegrations = (i: Integrations) => write("integrations.json", i);
export const getSeasonMode = async (): Promise<SeasonMode> => { const m = (await read<{ mode?: string }>("season.json", {})).mode; return isSeasonMode(m) ? m : "auto"; };
export const saveSeasonMode = (mode: SeasonMode) => write("season.json", { mode });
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
let tx: Promise<unknown> = Promise.resolve();
export function transaction<T>(fn: () => Promise<T>): Promise<T> {
  const run = tx.then(fn, fn);
  tx = run.catch(() => {});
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
