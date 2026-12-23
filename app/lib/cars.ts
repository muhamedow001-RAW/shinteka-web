import { applyFilter, isLightTruck, totalQty } from "./catalog";
import { lineName, lineOf, modelPath, modelSlug } from "./models";
import { wheelFull, wheelKind, type Prices } from "./prices";
import type { Tire } from "./types";

/**
 * Шины по марке машины: /shiny/na-avto/<машина>/. Спрос (Вордстат, 24.12, РФ в месяц): «шины на весту» 5,7 тыс.,
 * «размер шин нива» 7,7 тыс., «хавал размер шин» 2,2 тыс., «размер шин гранта» 2,1 тыс.
 *
 * Размеры — только с официальных сайтов производителей, каждая машина сверена вручную (source, checked).
 * Чужие базы подбора не копируем (ГК РФ, ст. 1334), по памяти ничего не дописываем: не подтвердилось — в список не идёт.
 * Добавить машину — одна запись ниже; страница, карта сайта, поиск и ссылки появятся сами.
 */
export interface CarSize {
  width: number; profile: number; diameter: number;
  /** наименьший индекс нагрузки, который называет завод; нет в источнике — не показываем и не фильтруем */
  load?: number;
  /** для какой версии, если размеры у версий разные */
  version?: string;
}
export interface Car {
  slug: string;
  name: string;
  /** «шины на …» */
  acc: string;
  /** «размер шин …» по-русски, как ищут */
  ru: string;
  /** кроссовер или внедорожник: монтаж по второй таблице прайса */
  big: boolean;
  /** начала слов, по которым поиск на сайте узнаёт машину; несколько — нужны все */
  match: string[][];
  sizes: CarSize[];
  /** чего в списке нет и что с этим делать */
  note: string;
  source: { title: string; url: string };
  checked: string;
}

const s = (width: number, profile: number, diameter: number, load?: number, version?: string): CarSize => ({ width, profile, diameter, load, version });

export const CARS: Car[] = [
  {
    slug: "lada-vesta", name: "LADA Vesta", acc: "Ладу Весту", ru: "Лада Веста", big: false, match: [["вест"], ["vesta"]],
    sizes: [s(185, 65, 15, 88, "седан и универсал SW"), s(195, 55, 16, 91, "седан и универсал SW"), s(205, 50, 17, 89, "SW Cross")],
    note: "У Vesta Cross и обычной Весты размеры разные: шины R17 рассчитаны на Cross. У спортивных версий размеры свои, смотрите табличку на машине.",
    source: { title: "LADA: руководство по эксплуатации Vesta и характеристики Vesta SW Cross", url: "https://static.lada.ru/vaz/files/exp_manual/lada_vesta_re_26_02_2020.pdf" }, checked: "2026-12-24",
  },
  {
    slug: "lada-granta", name: "LADA Granta", acc: "Ладу Гранту", ru: "Лада Гранта", big: false, match: [["грант"], ["granta"]],
    sizes: [s(175, 65, 14, 82), s(185, 60, 14, 82), s(185, 55, 15, 82)],
    note: "Размеры указаны для седана. У версий Cross, Sport и Drive Active они могут отличаться, сверьтесь с табличкой.",
    source: { title: "LADA: технические характеристики Granta седан", url: "https://www.lada.ru/cars/granta/sedan" }, checked: "2026-12-24",
  },
  {
    slug: "lada-largus", name: "LADA Largus", acc: "Ладу Ларгус", ru: "Лада Ларгус", big: false, match: [["ларгус"], ["largus"]],
    sizes: [s(185, 65, 15)],
    note: "Размер указан для универсала и фургона. Для Largus Cross завод мог указать другой, посмотрите табличку. Фургон часто ездит гружёным, поэтому индекс нагрузки проверьте отдельно.",
    source: { title: "LADA: характеристики Largus универсал и фургон", url: "https://www.lada.ru/price-info/new-largus/universal" }, checked: "2026-12-24",
  },
  {
    slug: "lada-niva-legend", name: "LADA Niva Legend", acc: "Ниву Легенд", ru: "Нива Легенд", big: true, match: [["нив", "легенд"], ["niva", "legend"], ["2121"], ["21214"]],
    sizes: [s(185, 75, 16, 93), s(175, 80, 16, 91)],
    note: "Размеры указаны для трёх- и пятидверной машины. У фургона и бортовой версии они другие. Раньше эта модель называлась LADA 4×4; если у вас машина прежних лет, сверьте размер с руководством.",
    source: { title: "LADA: технические характеристики Niva Legend", url: "https://ls.lada.ru/ls/cars/niva-legend/5dv/tth.html" }, checked: "2026-12-24",
  },
  {
    slug: "lada-niva-travel", name: "LADA Niva Travel", acc: "Ниву Тревел", ru: "Нива Тревел", big: true, match: [["нив", "тревел"], ["нив", "тревэл"], ["niva", "travel"]],
    sizes: [s(205, 70, 15, 95), s(205, 75, 15, 97), s(215, 65, 16, 98)],
    note: "Размеры указаны для Niva Travel. Для Chevrolet Niva прежних лет смотрите своё руководство: список мог отличаться.",
    source: { title: "LADA: технические характеристики Niva Travel", url: "https://www.lada.ru/en/cars/niva-travel/travel" }, checked: "2026-12-24",
  },
  {
    slug: "haval-jolion", name: "Haval Jolion", acc: "Haval Jolion", ru: "Хавал Джолион", big: true, match: [["джолион"], ["джулион"], ["джулиан"], ["jolion"]],
    sizes: [s(215, 60, 17, 96), s(225, 55, 18, 98)],
    note: "Какой из двух размеров стоит на вашей машине, зависит от комплектации.",
    source: { title: "Haval: характеристики Jolion", url: "https://haval.ru/models/haval-jolion/" }, checked: "2026-12-24",
  },
  {
    slug: "haval-m6", name: "Haval M6", acc: "Haval M6", ru: "Хавал М6", big: true, match: [["хавал", "м6"], ["хавейл", "м6"], ["haval", "m6"], ["хавал", "m6"]],
    sizes: [s(225, 65, 17)],
    note: "Индекс нагрузки на сайте производителя не указан, возьмите его с таблички на стойке двери.",
    source: { title: "Haval: характеристики M6", url: "https://haval.ru/models/haval-m6/" }, checked: "2026-12-24",
  },
  {
    slug: "haval-h3", name: "Haval H3", acc: "Haval H3", ru: "Хавал Н3", big: true, match: [["хавал", "н3"], ["хавал", "h3"], ["haval", "h3"]],
    sizes: [s(225, 60, 18, 100)],
    note: "Размер указан для H3, которую продают сейчас. У Hover H3 прежних лет он может быть другим.",
    source: { title: "Haval: характеристики H3", url: "https://haval.ru/models/haval-h3/" }, checked: "2026-12-24",
  },
  {
    slug: "haval-h9", name: "Haval H9", acc: "Haval H9", ru: "Хавал Н9", big: true, match: [["хавал", "н9"], ["хавал", "h9"], ["haval", "h9"]],
    sizes: [s(265, 60, 18, 114), s(265, 55, 19, 113)],
    note: "Машина тяжёлая, поэтому индекс нагрузки здесь особенно важен: шина того же размера с меньшим индексом не подойдёт.",
    source: { title: "Haval: характеристики H9", url: "https://haval.ru/models/haval-h9/" }, checked: "2026-12-24",
  },
];

export const CARS_PATH = "/shiny/na-avto/";
export const carPath = (c: Pick<Car, "slug">) => `${CARS_PATH}${c.slug}/`;
export const findCar = (slug: string) => CARS.find((c) => c.slug === slug) ?? null;

/** Шины этого размера, которые подходят по нагрузке. Лёгкогрузовые (C) не предлагаем: это шины для другого класса машин */
export function carTires(size: CarSize, list?: Tire[]): Tire[] {
  const f = { width: size.width, profile: size.profile, diameter: size.diameter };
  return applyFilter(f, list).filter((t) => !isLightTruck(t) && (!size.load || parseInt(t.loadIndex, 10) >= size.load));
}

export interface CarRow { key: string; href: string; label: string; note: string; price: number; set: number | null; qty: number }

/** По строке на модель, от дешёвого комплекта. Монтаж — по таблице прайса для этой машины */
export function carRows(p: Prices, car: Pick<Car, "big">, items: Tire[]): CarRow[] {
  const rows = new Map<string, CarRow>();
  for (const t of items) {
    const kind = [t.season === "winter" ? (t.studded ? "с шипами" : "липучка") : t.season === "summer" ? "летняя" : "всесезонная", t.runflat ? "RunFlat" : ""].filter(Boolean).join(", ");
    const key = `${t.brandSlug}/${modelSlug(t.brand, t.model)}/${kind}`;
    const set = totalQty(t) >= 4 ? 4 * (t.price + wheelFull(p, wheelKind(t, car.big), t.diameter)) : null;
    const row: CarRow = { key, href: modelPath(t.brandSlug, t.brand, t.model), label: `${t.brand} ${lineName(t.brand, lineOf(t.model))}`, note: kind, price: t.price, set, qty: totalQty(t) };
    const was = rows.get(key);
    if (!was || cmp(row, was) < 0) rows.set(key, row);
  }
  return [...rows.values()].sort(cmp);
}
const cmp = (a: CarRow, b: CarRow) => (a.set === null ? 1 : 0) - (b.set === null ? 1 : 0) || (a.set ?? a.price) - (b.set ?? b.price);

/** Машина в строке поиска: «шины на весту», «нива тревел». Просто «нива» или «хавал» — раздел со всеми машинами */
export function carLanding(tokens: string[]): string | null {
  const has = (stem: string) => tokens.some((t) => (/\d/.test(stem) ? t === stem : t.startsWith(stem)));
  const car = CARS.find((c) => c.match.some((stems) => stems.every(has)));
  if (car) return carPath(car);
  return ["нива", "ниву", "ниве", "нивы", "niva", "хавал", "хавейл", "haval", "лада", "ладу", "лады", "lada"].some((w) => tokens.includes(w)) ? CARS_PATH : null;
}
