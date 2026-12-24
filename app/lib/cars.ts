import { applyFilter, isLightTruck, totalQty } from "./catalog";
import { lineName, lineOf, modelPath, modelSlug } from "./models";
import { wheelFull, wheelKind, type Prices } from "./prices";
import type { Tire } from "./types";

/**
 * Шины по марке машины: /shiny/na-avto/<машина>/. Спрос (Вордстат, 24.12, Петербург и область, в месяц): «шины на
 * ниву» 734, «… хавал» 545, «… киа» 523, «… рено» 429, «… хендай» 367, «… шкода» 319, «… джили» 222, «… весту» 187, «… чери» 162.
 * Какие машины добавлять: спрос по Петербургу + самые продаваемые там за последние три года.
 *
 * Размеры — только с сайтов, прайс-листов и руководств производителей или их официальных дилеров, каждая машина сверена вручную (source, checked).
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
  {
    slug: "haval-f7", name: "Haval F7", acc: "Haval F7", ru: "Хавал Ф7", big: true, match: [["f7"]],
    sizes: [s(225, 60, 18, 100), s(235, 55, 19, 105)],
    note: "Размеры указаны для F7, который продают сейчас. У машин 2021 года и близких к ним встречается 225/65 R17: посмотрите табличку на стойке двери.",
    source: { title: "Haval: характеристики F7", url: "https://haval.ru/models/haval-f7/" }, checked: "2026-12-24",
  },
  {
    slug: "haval-dargo", name: "Haval Dargo", acc: "Haval Dargo", ru: "Хавал Дарго", big: true, match: [["дарго"], ["dargo"]],
    sizes: [s(235, 65, 18, 106), s(235, 60, 19, 107)],
    note: "Запаска у Dargo узкая, временная: на ней можно только доехать до шиномонтажа.",
    source: { title: "Haval: характеристики Dargo", url: "https://haval.ru/models/haval-dargo/" }, checked: "2026-12-24",
  },
  {
    slug: "haval-h7", name: "Haval H7", acc: "Haval H7", ru: "Хавал Н7", big: true, match: [["хавал", "h7"], ["haval", "h7"]],
    sizes: [s(235, 65, 18, 106), s(235, 60, 19, 107), s(245, 55, 19, 107)],
    note: "На 19-дюймовых дисках бывают два размера шин. Возьмите тот, что стоит на машине: ширина и высота у них разные.",
    source: { title: "Haval: характеристики H7", url: "https://haval.ru/models/haval-h7/" }, checked: "2026-12-24",
  },
  {
    slug: "belgee-x50", name: "Belgee X50", acc: "Belgee X50", ru: "Белджи Х50", big: true, match: [["белджи", "x50"], ["белджи", "50"], ["belgee", "x50"], ["белджи", "x"], ["belgee", "x"]],
    sizes: [s(215, 60, 17, undefined, "X50+"), s(215, 55, 18, undefined, "X50+"), s(215, 65, 16, undefined, "X50")],
    note: "X50 и X50+ — разные версии, и размеры у них свои. Название версии есть в документах на машину.",
    source: { title: "Belgee: комплектации X50 и X50+", url: "https://belgee.ru/model/belgee-x50-plus/" }, checked: "2026-12-24",
  },
  {
    slug: "belgee-x70", name: "Belgee X70", acc: "Belgee X70", ru: "Белджи Х70", big: true, match: [["белджи", "x70"], ["белджи", "70"], ["belgee", "x70"]],
    sizes: [s(225, 65, 17), s(225, 60, 18)],
    note: "Какой размер стоит на вашей машине, зависит от комплектации: младшие идут на 17-дюймовых дисках, старшие на 18-дюймовых.",
    source: { title: "Belgee: комплектации X70", url: "https://belgee.ru/model/belgee-x70-facelift/" }, checked: "2026-12-24",
  },
  {
    slug: "geely-monjaro", name: "Geely Monjaro", acc: "Geely Monjaro", ru: "Джили Монжаро", big: true, match: [["монжаро"], ["манжаро"], ["monjaro"]],
    sizes: [s(235, 50, 19), s(245, 45, 20)],
    note: "Младшая комплектация идёт на 19-дюймовых дисках, старшие на 20-дюймовых.",
    source: { title: "Geely: комплектации Monjaro", url: "https://showroom.geely-motors.com/catalog/geely/monjaro/976695" }, checked: "2026-12-24",
  },
  {
    slug: "tenet-t7", name: "Tenet T7", acc: "Tenet T7", ru: "Тенет Т7", big: true, match: [["тенет", "t7"], ["tenet", "t7"]],
    sizes: [s(225, 55, 18, undefined, "передний привод, по сайту марки"), s(225, 60, 18, undefined, "передний привод, по руководству"), s(225, 55, 19, undefined, "полный привод")],
    note: "Для переднеприводной T7 официальные источники расходятся: на сайте марки указан 225/55 R18, в руководстве к машине 225/60 R18. Смотрите на боковину своих шин и табличку на стойке двери, другой высоты не берите.",
    source: { title: "Шувалово-Моторс, официальный дилер Tenet: размеры шин по сайту и руководству", url: "https://tenet-shuvalovo.ru/tenet/news/zimnie-shiny-tenet-razmery-davlenie-datchiki/" }, checked: "2026-12-24",
  },
  {
    slug: "tenet-t4", name: "Tenet T4", acc: "Tenet T4", ru: "Тенет Т4", big: true, match: [["тенет", "t4"], ["tenet", "t4"], ["тенет", "t4l"], ["tenet", "t4l"]],
    sizes: [s(215, 65, 16, undefined, "механика"), s(215, 60, 17, undefined, "робот"), s(225, 60, 18, undefined, "T4L")],
    note: "Размер зависит от коробки передач и версии: T4 и T4L идут на разных шинах.",
    source: { title: "Шувалово-Моторс, официальный дилер Tenet: размеры шин T4 и T4L", url: "https://tenet-shuvalovo.ru/tenet/news/zimnie-shiny-tenet-razmery-davlenie-datchiki/" }, checked: "2026-12-24",
  },
  {
    slug: "changan-uni-s", name: "Changan UNI-S", acc: "Changan UNI-S", ru: "Чанган Юни-С", big: true, match: [["юни", "с"], ["uni", "s"], ["юнис"], ["unis"]],
    sizes: [s(225, 55, 19)],
    note: "Размер указан для UNI-S нынешнего поколения. Для CS55 и CS55 Plus прежних лет он может быть другим.",
    source: { title: "Официальный дилер Changan: характеристики UNI-S", url: "https://mag-motors.changanauto.ru/models/uni-s-gen4/" }, checked: "2026-12-24",
  },
  {
    slug: "chery-tiggo-7-pro", name: "Chery Tiggo 7 Pro", acc: "Chery Tiggo 7 Pro", ru: "Чери Тигго 7 Про", big: true, match: [["тигго", "7"], ["тиго", "7"], ["tiggo", "7"]],
    sizes: [s(225, 65, 17), s(225, 60, 18)],
    note: "Размеры указаны для Tiggo 7 Pro. Tiggo 7 Pro Max выпускают на 18- и 19-дюймовых дисках, поэтому владельцам Max нужно свериться с табличкой на стойке двери.",
    source: { title: "Chery: характеристики Tiggo 7 Pro", url: "https://7pro.chery.ru/" }, checked: "2026-12-24",
  },
  {
    slug: "chery-tiggo-8", name: "Chery Tiggo 8", acc: "Chery Tiggo 8", ru: "Чери Тигго 8", big: true, match: [["тигго", "8"], ["тиго", "8"], ["tiggo", "8"]],
    sizes: [s(235, 55, 18), s(235, 50, 19)],
    note: "Размер R19 относится к Tiggo 8 Pro Max. Обычный Tiggo 8 идёт на 235/55 R18.",
    source: { title: "Chery: характеристики Tiggo 8 и Tiggo 8 Pro Max", url: "https://www.chery.ru/models/newtiggo8promax/" }, checked: "2026-12-24",
  },
  {
    slug: "voyah-free", name: "Voyah Free", acc: "Voyah Free", ru: "Воя Фри", big: true, match: [["voyah"], ["воях"], ["войя"], ["воя"]],
    sizes: [s(255, 45, 20)],
    note: "Машина тяжёлая, больше двух тонн, поэтому индекс нагрузки обязательно сверьте с табличкой.",
    source: { title: "Voyah: характеристики Free", url: "https://voyah.ru/voyah-free" }, checked: "2026-12-24",
  },
  {
    slug: "kia-rio", name: "Kia Rio", acc: "Kia Rio", ru: "Киа Рио", big: false, match: [["рио"], ["rio"]],
    sizes: [s(185, 65, 15), s(195, 55, 16)],
    note: "Размеры указаны для Rio последнего поколения. У Rio X на 16-дюймовых дисках стоит 195/60 R16.",
    source: { title: "Kia: комплектации Rio и рекомендованные размеры к дискам", url: "https://www.kia.ru/service/accessories/52910H0500/" }, checked: "2026-12-24",
  },
  {
    slug: "kia-sportage", name: "Kia Sportage", acc: "Kia Sportage", ru: "Киа Спортейдж", big: true, match: [["спортейдж"], ["спортедж"], ["спортаж"], ["sportage"]],
    sizes: [s(235, 65, 17, undefined, "нынешнее поколение"), s(235, 60, 18, undefined, "нынешнее поколение"), s(235, 55, 19, undefined, "нынешнее поколение"), s(215, 70, 16, undefined, "2018–2019 годы"), s(225, 60, 17, undefined, "2018–2019 годы"), s(245, 45, 19, undefined, "2018–2019 годы")],
    note: "У поколений Sportage разные размеры, хотя диски могут быть одного диаметра. Год выпуска машины есть в СТС.",
    source: { title: "Kia: технические характеристики Sportage", url: "https://www.kia.ru/models/sportage/properties/" }, checked: "2026-12-24",
  },
  {
    slug: "kia-sorento", name: "Kia Sorento", acc: "Kia Sorento", ru: "Киа Соренто", big: true, match: [["соренто"], ["сорент"], ["sorento"]],
    sizes: [s(235, 65, 17), s(235, 60, 18), s(235, 55, 19)],
    note: "Базовые версии идут на 17-дюймовых дисках, старшие на 18- и 19-дюймовых.",
    source: { title: "Kia: комплектации Sorento", url: "https://www.kia.ru/models/sorento/options/" }, checked: "2026-12-24",
  },
  {
    slug: "hyundai-creta", name: "Hyundai Creta", acc: "Hyundai Creta", ru: "Хендай Крета", big: true, match: [["крет"], ["creta"]],
    sizes: [s(205, 65, 16), s(215, 60, 17, 96)],
    note: "Размер зависит от комплектации: 16-дюймовые колёса ставили на младшие, 17-дюймовые на старшие.",
    source: { title: "Hyundai: прайс-лист и руководство Creta", url: "https://www.configurator.hyundai.ru/price_list/New_Creta.pdf" }, checked: "2026-12-24",
  },
  {
    slug: "hyundai-solaris", name: "Hyundai Solaris", acc: "Hyundai Solaris", ru: "Хендай Солярис", big: false, match: [["солярис"], ["solaris"]],
    sizes: [s(185, 65, 15), s(195, 55, 16)],
    note: "Размеры указаны для Solaris второго поколения. У первого могут быть и 14-дюймовые колёса, сверьтесь с табличкой.",
    source: { title: "Hyundai: прайс-листы Solaris", url: "https://www.configurator.hyundai.ru/price_list/SOLARIS.pdf" }, checked: "2026-12-24",
  },
  {
    slug: "hyundai-tucson", name: "Hyundai Tucson", acc: "Hyundai Tucson", ru: "Хендай Туксон", big: true, match: [["туксон"], ["туссан"], ["tucson"]],
    sizes: [s(225, 60, 17), s(245, 45, 19)],
    note: "Размеры указаны для Tucson, который продавали до смены поколения в 2021 году. У более новой машины сверьтесь с табличкой.",
    source: { title: "Hyundai: прайс-лист Tucson", url: "https://www.configurator.hyundai.ru/price_list/Tucson.pdf" }, checked: "2026-12-24",
  },
  {
    slug: "renault-duster", name: "Renault Duster", acc: "Renault Duster", ru: "Рено Дастер", big: true, match: [["дастер"], ["duster"]],
    sizes: [s(215, 65, 16), s(215, 60, 17)],
    note: "Машины первого поколения шли на 16-дюймовых колёсах, 17-дюймовые появились у нового Duster.",
    source: { title: "Renault: брошюра нового Duster и прайс-лист 2020 года", url: "https://cdn.group.renault.com/ren/ru/newduster/pdf/new%20duster%20260x205.pdf.asset.pdf/df4ca15137.pdf" }, checked: "2026-12-24",
  },
  {
    slug: "skoda-octavia", name: "Skoda Octavia", acc: "Skoda Octavia", ru: "Шкода Октавия", big: false, match: [["октави"], ["octavia"]],
    sizes: [s(195, 65, 15), s(205, 55, 16), s(225, 45, 17)],
    note: "Размеры указаны для Octavia A7. Для других поколений и версий RS и Scout посмотрите табличку.",
    source: { title: "Skoda: технические характеристики Octavia A7", url: "https://www.skoda-avto.ru/models/new-octavia/pages/specifications.aspx" }, checked: "2026-12-24",
  },
  {
    slug: "skoda-rapid", name: "Skoda Rapid", acc: "Skoda Rapid", ru: "Шкода Рапид", big: false, match: [["рапид"], ["rapid"]],
    sizes: [s(185, 60, 15), s(215, 45, 16), s(175, 70, 14)],
    note: "Размеры указаны для Rapid первого российского поколения. У отдельных серий на 16-дюймовых дисках стоит 195/55 R16.",
    source: { title: "Skoda: технические характеристики Rapid", url: "https://www.skoda-avto.ru/models/rapid_old/pricelist" }, checked: "2026-12-24",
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

const LATIN: Record<string, string> = { х: "x", н: "h", м: "m", т: "t", ф: "f" };
const MAKES = /^(нив[аеуы]|niva|хавал|хавейл|haval|лад[ауы]|lada|ки[ая]|kia|хенда[йи]|хундай|хюндай|hyundai|рено|renault|шкод[ауы]|skoda|джили|geely|чери|chery|тенет|tenet|белджи|belgee|чанган|changan)$/;
/** Машина в строке поиска: «шины на весту», «нива тревел». Просто «нива» или «хавал» — раздел со всеми машинами */
export function carLanding(tokens: string[]): string | null {
  // «х50», «м6», «ф7» пишут и кириллицей; короткое слово и индекс модели — только целиком, длинное — по началу
  const all = [...tokens, ...tokens.filter((t) => /\d/.test(t)).map((t) => t.replace(/[хнмтф]/g, (c) => LATIN[c]))];
  const has = (stem: string) => all.some((t) => (/\d/.test(stem) || stem.length < 3 ? t === stem : t.startsWith(stem)));
  const car = CARS.find((c) => c.match.some((stems) => stems.every(has)));
  if (car) return carPath(car);
  return tokens.some((t) => MAKES.test(t)) ? CARS_PATH : null;
}
