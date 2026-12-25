/**
 * Прайс шиномонтажа, ремонта дисков и хранения (прайс владельца 01.12). Хранится в data/prices.json,
 * правится в админке (/admin/ceny/). Здесь — типы, начальные значения и расчёты (без доступа к файлам — можно в браузере).
 */

export type MountKind = "car" | "lp";
export type RowId = "wheel" | "demount" | "mount" | "balance" | "wash";

export interface MountTable {
  kind: MountKind;
  title: string;
  note: string;
  /** подписи колонок: R13–14 … R23+ (+ «Кат. C» у легковых) */
  cols: string[];
  /** цена за 1 колесо по каждой операции */
  rows: { id: RowId; name: string; cells: number[] }[];
  /** «Итого за 1 колесо» из прайса — его и берём в расчёт полного шиномонтажа */
  total1: number[];
}

export interface Prices {
  mount: MountTable[];
  /** M/T (грязевые) — надбавка к таблице «низкий профиль / внедорожники», % */
  mtPct: number;
  extras: { name: string; price: string }[];
  rimsCast: { cols: string[]; from: number[] };
  rimsSteelFrom: number;
  storage: { pointId: string; cols: string[]; noRims: number[]; withRims: number[]; note: string };
  footnote: string;
}

/** Цена доп. работы из прайса текстом («400», «от 1 000»); нет строки — undefined */
export const extraPrice = (p: Pick<Prices, "extras">, name: string) => p.extras.find((x) => x.name === name)?.price.replace(/\d{4,}/g, (n) => Number(n).toLocaleString("ru-RU"));

export const ROW_NAMES: Record<RowId, string> = {
  wheel: "Снятие и установка колеса",
  demount: "Демонтаж шины с диска",
  mount: "Монтаж шины на диск",
  balance: "Балансировка",
  wash: "Мойка колеса",
};

const DIAM_COLS = ["R13–14", "R15", "R16", "R17", "R18", "R19", "R20", "R21–22", "R23+"];
const rows = (wheel: number[], dm: number[], bal: number[], wash: number[]) => [
  { id: "wheel" as const, name: ROW_NAMES.wheel, cells: wheel },
  { id: "demount" as const, name: ROW_NAMES.demount, cells: dm },
  { id: "mount" as const, name: ROW_NAMES.mount, cells: [...dm] },
  { id: "balance" as const, name: ROW_NAMES.balance, cells: bal },
  { id: "wash" as const, name: ROW_NAMES.wash, cells: wash },
];

export const SEED_PRICES: Prices = {
  mount: [
    {
      kind: "car",
      title: "Легковые автомобили",
      note: "Обычный профиль. «Кат. C» — лёгкогрузовые шины с индексом C.",
      cols: [...DIAM_COLS, "Кат. C"],
      rows: rows(
        [150, 200, 200, 250, 250, 300, 300, 350, 500, 350],
        [150, 150, 200, 200, 250, 250, 300, 350, 500, 200],
        [150, 200, 200, 250, 300, 300, 350, 350, 500, 350],
        Array(10).fill(100),
      ),
      total1: [700, 800, 900, 1000, 1100, 1200, 1350, 1500, 2100, 1250],
    },
    {
      kind: "lp",
      title: "Низкий профиль, RunFlat, внедорожники, нестандарт",
      note: "Низкий профиль — 40 и ниже. Грязевые шины M/T — плюс 50%.",
      cols: [...DIAM_COLS],
      rows: rows(
        [250, 250, 250, 250, 300, 300, 300, 400, 600],
        [150, 200, 250, 250, 300, 350, 350, 400, 600],
        [200, 250, 250, 300, 300, 300, 400, 400, 550],
        Array(9).fill(150),
      ),
      total1: [900, 1050, 1150, 1250, 1350, 1450, 1600, 1750, 2500],
    },
  ],
  mtPct: 50,
  extras: [
    { name: "Мойка колёс без полного шиномонтажа (легковое авто)", price: "150" },
    { name: "Мойка колёс без полного шиномонтажа (внедорожники, паркетники)", price: "250" },
    { name: "Демонтаж сорванных секреток и крепежа", price: "от 1000" },
    { name: "Замена крепежа (гайки, болты)", price: "50 за шт" },
    { name: "Зачистка диска и нанесение герметика", price: "от 200" },
    { name: "Зачистка диска и нанесение воска", price: "от 400" },
    { name: "Зачистка ступицы и обработка смазкой", price: "от 150" },
    { name: "Примерка диска без снятия-установки", price: "250" },
    { name: "Проверка дисков на геометрию", price: "150" },
    { name: "Чистка привалочной поверхности диска с центральным отверстием", price: "200" },
    { name: "Чистка обода шины", price: "от 100" },
    { name: "Балансировка цветными грузами", price: "100" },
    { name: "Демонтаж / монтаж камеры", price: "100 / 100" },
    { name: "Снятие скотча с диска", price: "от 250" },
    { name: "Комплект пакетов для шин", price: "200" },
    { name: "Аргонная сварка", price: "от 2000" },
    { name: "Установка грибка", price: "от 700" },
    { name: "Установка жгута без снятия колеса", price: "400" },
    { name: "Установка запаски", price: "от 300" },
    { name: "Утилизация шины", price: "200" },
    { name: "Установка сборного вентиля", price: "150" },
    { name: "Установка / снятие датчика давления", price: "200 / 200" },
    { name: "Замена вентиля", price: "100" },
    { name: "Установка заплатки", price: "от 500" },
    { name: "Адаптация шины", price: "от 200" },
    { name: "Взрывная накачка колеса", price: "от 300" },
  ],
  rimsCast: { cols: ["R13–R14", "R15–R16", "R17–R18", "R19–R20", "R21–R22"], from: [1500, 2000, 2500, 3000, 3500] },
  rimsSteelFrom: 1000,
  storage: { pointId: "rustaveli", cols: ["R13–R16", "R17–R22"], noRims: [3000, 4000], withRims: [4000, 5000], note: "Дополнительная услуга, только на точке Руставели. Точную цену и срок назовут на точке." },
  footnote: "Иные виды работ — по согласованию с мастером.",
};

/** Диаметр → колонка прайса: R13–14, R15 … R20, R21–22, R23+ */
export function colIndex(d: number): number {
  if (d <= 14) return 0;
  if (d >= 23) return 8;
  if (d >= 21) return 7;
  return d - 14;
}

/** Лёгкогрузовые (C) — колонка «Кат. C» легковой таблицы, поэтому всегда "car" */
export const tireKind = (t: { profile: number; runflat: boolean; lightTruck?: boolean }): MountKind => (t.lightTruck ? "car" : t.profile <= 40 || t.runflat ? "lp" : "car");

/**
 * Таблица прайса с учётом машины: «низкий профиль, RunFlat, внедорожники». Шину видим сами, машину — нет:
 * покупатель отмечает «большая машина» в корзине (владелец 23.12). Лёгкогрузовые (C) — всегда своя колонка.
 */
export const wheelKind = (t: { profile: number; runflat: boolean; lightTruck?: boolean }, bigCar = false): MountKind => (bigCar && !t.lightTruck ? "lp" : tireKind(t));

/** Доплата за большую машину на одно колесо: разница двух таблиц прайса (R15–R22 — 250 ₽, комплект 1000 ₽) */
export const bigCarExtra = (p: Prices, svc: OrderMount, t: { profile: number; runflat: boolean; lightTruck?: boolean; diameter: number }) =>
  Math.max(0, mountForWheel(p, svc, wheelKind(t, true), t.diameter, t.lightTruck) - mountForWheel(p, svc, tireKind(t), t.diameter, t.lightTruck));

const table = (p: Prices, kind: MountKind) => p.mount.find((m) => m.kind === kind) ?? p.mount[0];

/** Колонка прайса: лёгкогрузовая шина — «Кат. C» (если колонка есть в таблице), иначе по диаметру */
const col = (t: { cols: string[] }, d: number, lightTruck = false) => {
  const c = lightTruck ? t.cols.findIndex((x) => /кат\.?\s*[cс]$/i.test(x.trim())) : -1;
  return c >= 0 ? c : colIndex(d);
};

/** Полный шиномонтаж 1 колеса (снятие-установка, перебортовка, балансировка, мойка) — «Итого за 1 колесо» из прайса */
export const wheelFull = (p: Prices, kind: MountKind, d: number, lightTruck = false) => {
  const t = table(p, kind);
  return t.total1[col(t, d, lightTruck)] ?? 0;
};

/** Сборка колеса: шина на диск без снятия с машины — демонтаж + монтаж + балансировка */
export function wheelAssemble(p: Prices, kind: MountKind, d: number, lightTruck = false): number {
  const t = table(p, kind), i = col(t, d, lightTruck);
  return (["demount", "mount", "balance"] as const).reduce((a, id) => a + (t.rows.find((r) => r.id === id)?.cells[i] ?? 0), 0);
}

export type OrderMount = "replace" | "assemble";
export const mountForWheel = (p: Prices, svc: OrderMount, kind: MountKind, d: number, lightTruck = false) => (svc === "replace" ? wheelFull(p, kind, d, lightTruck) : wheelAssemble(p, kind, d, lightTruck));

/** Цена комплекта (4 колеса) — для таблиц и подписей */
export const setFull = (p: Prices, kind: MountKind, d: number, lightTruck = false) => wheelFull(p, kind, d, lightTruck) * 4;

/** Строки прайса, где «Итого» не равно сумме операций — показать владельцу */
export function totalsMismatch(p: Prices): string[] {
  const out: string[] = [];
  for (const t of p.mount) t.total1.forEach((tot, i) => {
    const sum = t.rows.reduce((a, r) => a + (r.cells[i] ?? 0), 0);
    if (sum !== tot) out.push(`${t.title}, ${t.cols[i]}: сумма операций ${sum}, итого ${tot}`);
  });
  return out;
}
