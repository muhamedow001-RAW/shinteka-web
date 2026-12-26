import { applyFilter, isLightTruck, totalQty } from "./catalog";
import { lineName, lineOf, modelPath, modelSlug } from "./models";
import { wheelFull, wheelKind, type Prices } from "./prices";
import { seasonRank } from "./season";
import type { Season, Tire } from "./types";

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
/** Давление в холодных шинах, бар. front/rear — обычная загрузка, fullFront/fullRear — полная, если завод даёт её отдельно */
export interface PressureRow { label: string; front: number; rear: number; fullFront?: number; fullRear?: number }
/**
 * Норма давления — только из руководства к машине или от официального дилера со ссылкой на него; руководство не открылось — нужны две независимые копии с одинаковыми цифрами.
 * rows пустой — в руководстве цифр нет, завод отсылает к табличке: так и пишем, чужие «2,3 бара» не повторяем.
 */
export interface Pressure { rows: PressureRow[]; note: string; source: { title: string; url: string }; checked: string }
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
  pressure?: Pressure;
}

const s = (width: number, profile: number, diameter: number, load?: number, version?: string): CarSize => ({ width, profile, diameter, load, version });

export const CARS: Car[] = [
  {
    slug: "lada-vesta", name: "LADA Vesta", acc: "Ладу Весту", ru: "Лада Веста", big: false, match: [["вест"], ["vesta"]],
    sizes: [s(185, 65, 15, 88, "седан и универсал SW"), s(195, 55, 16, 91, "седан и универсал SW"), s(205, 50, 17, 89, "SW Cross")],
    note: "У Vesta Cross и обычной Весты размеры разные: шины R17 рассчитаны на Cross. У спортивных версий размеры свои, смотрите табличку на машине.",
    source: { title: "LADA: руководство по эксплуатации Vesta и характеристики Vesta SW Cross", url: "https://static.lada.ru/vaz/files/exp_manual/lada_vesta_re_26_02_2020.pdf" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "все заводские размеры", front: 2.2, rear: 2.2 }],
      note: "Одна норма для R15, R16 и R17, седана, универсала и Cross. Данные из руководства к Vesta, которую выпускали до появления Vesta NG: у NG сверьтесь со своим руководством.",
      source: { title: "LADA: руководство по эксплуатации Vesta, таблица 1", url: "https://mcgrp.ru/files/viewer/340531/121" }, checked: "2026-12-24",
    },
  },
  {
    slug: "lada-granta", name: "LADA Granta", acc: "Ладу Гранту", ru: "Лада Гранта", big: false, match: [["грант"], ["granta"]],
    sizes: [s(175, 65, 14, 82), s(185, 60, 14, 82), s(185, 55, 15, 82)],
    note: "Размеры указаны для седана. У версий Cross, Sport и Drive Active они могут отличаться, сверьтесь с табличкой.",
    source: { title: "LADA: технические характеристики Granta седан", url: "https://www.lada.ru/cars/granta/sedan" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "R14 и R15", front: 2.0, rear: 2.0, fullFront: 2.0, fullRear: 2.2 }],
      note: "При полной загрузке подкачивают только задние колёса. Полной завод считает загрузку, когда в машине больше трёх взрослых или трое и 50 кг груза в багажнике.",
      source: { title: "LADA: руководство по эксплуатации Granta, таблица 3а", url: "https://mcgrp.ru/files/viewer/340554/116" }, checked: "2026-12-24",
    },
  },
  {
    slug: "lada-largus", name: "LADA Largus", acc: "Ладу Ларгус", ru: "Лада Ларгус", big: false, match: [["ларгус"], ["largus"]],
    sizes: [s(185, 65, 15)],
    note: "Размер указан для универсала и фургона. Для Largus Cross завод мог указать другой, посмотрите табличку. Фургон часто ездит гружёным, поэтому индекс нагрузки проверьте отдельно.",
    source: { title: "LADA: характеристики Largus универсал и фургон", url: "https://www.lada.ru/price-info/new-largus/universal" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "185/65 R15, индекс 88", front: 2.4, rear: 2.6 }, { label: "185/65 R15, индекс 92", front: 2.4, rear: 3.0 }],
      note: "Норма задних колёс зависит от индекса нагрузки шины, он написан на боковине сразу после размера. Фургон завод выпускает только на шинах с индексом 92.",
      source: { title: "LADA: руководство по эксплуатации Largus, таблица 1", url: "https://mcgrp.ru/files/viewer/340547/92" }, checked: "2026-12-24",
    },
  },
  {
    slug: "lada-niva-legend", name: "LADA Niva Legend", acc: "Ниву Легенд", ru: "Нива Легенд", big: true, match: [["нив", "легенд"], ["niva", "legend"], ["2121"], ["21214"]],
    sizes: [s(185, 75, 16, 93), s(175, 80, 16, 91)],
    note: "Размеры указаны для трёх- и пятидверной машины. У фургона и бортовой версии они другие. Раньше эта модель называлась LADA 4×4; если у вас машина прежних лет, сверьте размер с руководством.",
    source: { title: "LADA: технические характеристики Niva Legend", url: "https://ls.lada.ru/ls/cars/niva-legend/5dv/tth.html" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "185/75 R16 и 175/80 R16", front: 2.1, rear: 1.9 }],
      note: "Спереди давление выше, чем сзади: у Niva Legend это не ошибка, а заводская норма.",
      source: { title: "LADA: руководство по эксплуатации Niva Legend, таблица 1", url: "https://dbauto.ru/manual/instrukcziya-lada-niva-legend-2025/view-page-81/" }, checked: "2026-12-24",
    },
  },
  {
    slug: "lada-niva-travel", name: "LADA Niva Travel", acc: "Ниву Тревел", ru: "Нива Тревел", big: true, match: [["нив", "тревел"], ["нив", "тревэл"], ["niva", "travel"]],
    sizes: [s(205, 70, 15, 95), s(205, 75, 15, 97), s(215, 65, 16, 98)],
    note: "Размеры указаны для Niva Travel. Для Chevrolet Niva прежних лет смотрите своё руководство: список мог отличаться.",
    source: { title: "LADA: технические характеристики Niva Travel", url: "https://www.lada.ru/en/cars/niva-travel/travel" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "205/70 R15 и 205/75 R15", front: 1.9, rear: 1.9 }, { label: "215/65 R16", front: 2.0, rear: 2.0 }],
      note: "На 16-дюймовых колёсах норма чуть выше. С Niva Legend эти цифры не путайте: у неё своё руководство и другие значения.",
      source: { title: "LADA: руководство по эксплуатации Niva Travel", url: "https://xn--80aal0a.xn--80asehdb/reviews-tests/lada-niva-travel-reviews-tests/5659-rekomendovannyj-razmer-shin-i-diskov-chevrolet-lada-niva.html" }, checked: "2026-12-24",
    },
  },
  {
    slug: "haval-jolion", name: "Haval Jolion", acc: "Haval Jolion", ru: "Хавал Джолион", big: true, match: [["джолион"], ["джулион"], ["джулиан"], ["jolion"]],
    sizes: [s(215, 60, 17, 96), s(225, 55, 18, 98)],
    note: "Какой из двух размеров стоит на вашей машине, зависит от комплектации.",
    source: { title: "Haval: характеристики Jolion", url: "https://haval.ru/models/haval-jolion/" }, checked: "2026-12-24",
    pressure: {
      rows: [],
      note: "В руководстве к Jolion цифр нет: завод отсылает к табличке на стойке кузова со стороны водителя. Поэтому советы «качайте 2,3» из интернета сверяйте с ней.",
      source: { title: "Haval: руководство по эксплуатации Jolion", url: "https://haval.ru/owners/instructions/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "haval-m6", name: "Haval M6", acc: "Haval M6", ru: "Хавал М6", big: true, match: [["хавал", "м6"], ["хавейл", "м6"], ["haval", "m6"], ["хавал", "m6"]],
    sizes: [s(225, 65, 17, 102)],
    note: "В руководстве к M6 указан один размер шин. Запаска узкая, временная: на ней можно только доехать до шиномонтажа.",
    source: { title: "Haval: характеристики M6 и руководство по эксплуатации", url: "https://haval.ru/models/haval-m6/" }, checked: "2026-12-25",
    pressure: {
      rows: [],
      note: "В руководстве к M6 цифр нет: завод отсылает к табличке на средней стойке кузова. Официальные дилеры называют разные значения, поэтому верьте табличке.",
      source: { title: "Haval: руководство по эксплуатации M6, раздел «Технические характеристики шин»", url: "https://haval.ru/owners/instructions/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "haval-h3", name: "Haval H3", acc: "Haval H3", ru: "Хавал Н3", big: true, match: [["хавал", "н3"], ["хавал", "h3"], ["haval", "h3"]],
    sizes: [s(225, 60, 18, 100)],
    note: "Размер указан для H3, которую продают сейчас. У Hover H3 прежних лет он может быть другим.",
    source: { title: "Haval: характеристики H3", url: "https://haval.ru/models/haval-h3/" }, checked: "2026-12-24",
    pressure: {
      rows: [],
      note: "В руководстве к H3 цифр нет: завод отсылает к табличке на средней стойке кузова. Давление проверяйте на остывших шинах.",
      source: { title: "Haval: руководство по эксплуатации H3, раздел «Спецификация шин»", url: "https://haval.ru/owners/instructions/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "haval-h9", name: "Haval H9", acc: "Haval H9", ru: "Хавал Н9", big: true, match: [["хавал", "н9"], ["хавал", "h9"], ["haval", "h9"]],
    sizes: [s(265, 60, 18, 114), s(265, 55, 19, 113)],
    note: "Машина тяжёлая, поэтому индекс нагрузки здесь особенно важен: шина того же размера с меньшим индексом не подойдёт.",
    source: { title: "Haval: характеристики H9", url: "https://haval.ru/models/haval-h9/" }, checked: "2026-12-24",
    pressure: {
      rows: [],
      note: "В руководстве к H9 цифр нет: завод отсылает к табличке в нижней части стойки левой передней двери.",
      source: { title: "Haval: руководство по эксплуатации H9, раздел «Технические характеристики шин»", url: "https://haval.ru/owners/instructions/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "haval-f7", name: "Haval F7", acc: "Haval F7", ru: "Хавал Ф7", big: true, match: [["f7"]],
    sizes: [s(225, 60, 18, 100, "новый F7"), s(235, 55, 19, 105, "новый F7"), s(225, 65, 17, 102, "F7 2021–2024 годов"), s(225, 55, 19, 99, "F7 2021–2024 годов")],
    note: "У F7 прежних лет и у нового размеры разные, даже на 19-дюймовых дисках. Перед покупкой посмотрите размер на боковине своей шины.",
    source: { title: "Haval: руководства по эксплуатации F7 (новый и 2021–2024 годов)", url: "https://haval.ru/models/haval-f7/" }, checked: "2026-12-25",
    pressure: {
      rows: [],
      note: "В руководствах к F7 цифр нет, ни к новому, ни к машинам 2021–2024 годов: завод отсылает к табличке на средней стойке кузова. Официальные дилеры называют разные значения, поэтому верьте табличке.",
      source: { title: "Haval: руководство по эксплуатации F7, раздел «Технические характеристики шин»", url: "https://haval.ru/owners/instructions/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "haval-dargo", name: "Haval Dargo", acc: "Haval Dargo", ru: "Хавал Дарго", big: true, match: [["дарго"], ["dargo"]],
    sizes: [s(235, 65, 18, 106), s(235, 60, 19, 107)],
    note: "Запаска у Dargo узкая, временная: на ней можно только доехать до шиномонтажа.",
    source: { title: "Haval: характеристики Dargo", url: "https://haval.ru/models/haval-dargo/" }, checked: "2026-12-24",
    pressure: {
      rows: [],
      note: "В руководстве к Dargo цифр нет: завод отсылает к табличке на стойке кузова со стороны водителя. Давление проверяйте на остывших шинах.",
      source: { title: "Haval: руководство по эксплуатации Dargo", url: "https://haval.ru/owners/instructions/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "haval-h7", name: "Haval H7", acc: "Haval H7", ru: "Хавал Н7", big: true, match: [["хавал", "h7"], ["haval", "h7"]],
    sizes: [s(235, 65, 18, 106), s(235, 60, 19, 107), s(245, 55, 19, 107)],
    note: "На 19-дюймовых дисках бывают два размера шин. Возьмите тот, что стоит на машине: ширина и высота у них разные.",
    source: { title: "Haval: характеристики H7", url: "https://haval.ru/models/haval-h7/" }, checked: "2026-12-25",
    pressure: {
      rows: [],
      note: "В руководстве к H7 цифр нет: завод отсылает к наклейке под замком стойки двери. Давление и температуру в шинах H7 показывает и на экране.",
      source: { title: "Haval: руководство по эксплуатации H7, раздел «Технические характеристики шин»", url: "https://haval.ru/owners/instructions/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "belgee-x50", name: "Belgee X50", acc: "Belgee X50", ru: "Белджи Х50", big: true, match: [["белджи", "x50"], ["белджи", "50"], ["belgee", "x50"], ["белджи", "x"], ["belgee", "x"]],
    sizes: [s(215, 60, 17, undefined, "X50 и X50+"), s(215, 55, 18, undefined, "X50 и X50+"), s(215, 65, 16, undefined, "X50")],
    note: "X50 выпускают на 16-, 17- и 18-дюймовых дисках, X50+ на 17- и 18-дюймовых. Свой размер посмотрите на боковине шины или на табличке в проёме двери.",
    source: { title: "Belgee: комплектации X50 и X50+", url: "https://belgee.ru/model/belgee-x50-plus/" }, checked: "2026-12-25",
    pressure: {
      rows: [{ label: "X50, 215/65 R16", front: 2.3, rear: 2.3, fullFront: 2.5, fullRear: 2.5 }, { label: "X50, R17 и R18", front: 2.2, rear: 2.2 }, { label: "X50+, R17 и R18", front: 2.3, rear: 2.3, fullFront: 2.5, fullRear: 2.5 }],
      note: "У X50 и X50+ нормы разные, поэтому сначала посмотрите в документах, какая у вас версия. Для X50 на R17 и R18 отдельной цифры на полную загрузку в руководстве нет.",
      source: { title: "Belgee: руководства по эксплуатации X50 и X50+", url: "https://belgee.ru/for-owners/service/technical-maintenance-usermanual/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "belgee-x70", name: "Belgee X70", acc: "Belgee X70", ru: "Белджи Х70", big: true, match: [["белджи", "x70"], ["белджи", "70"], ["belgee", "x70"]],
    sizes: [s(225, 65, 17), s(225, 60, 18)],
    note: "Какой размер стоит на вашей машине, зависит от комплектации: младшие идут на 17-дюймовых дисках, старшие на 18-дюймовых.",
    source: { title: "Belgee: комплектации X70", url: "https://belgee.ru/model/belgee-x70-facelift/" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "225/65 R17 и 225/60 R18", front: 2.2, rear: 2.2 }],
      note: "Норма одна для обоих размеров. Отдельных цифр для полной загрузки в руководстве нет. Докатку качают сильнее, до 4,2 бар.",
      source: { title: "Belgee: руководство по эксплуатации X70, раздел «Технические данные»", url: "https://belgee.ru/for-owners/service/technical-maintenance-usermanual/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "geely-monjaro", name: "Geely Monjaro", acc: "Geely Monjaro", ru: "Джили Монжаро", big: true, match: [["монжаро"], ["манжаро"], ["monjaro"]],
    sizes: [s(235, 50, 19), s(245, 45, 20)],
    note: "Младшая комплектация идёт на 19-дюймовых дисках, старшие на 20-дюймовых.",
    source: { title: "Geely: комплектации Monjaro", url: "https://showroom.geely-motors.com/catalog/geely/monjaro/976695" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "235/50 R19 и 245/45 R20", front: 2.3, rear: 2.3 }],
      note: "Норма одна для обоих размеров. Отдельных цифр для полной загрузки в руководстве нет. Докатку качают сильнее, до 4,2 бар.",
      source: { title: "Geely: руководство по эксплуатации Monjaro, раздел «Колёса и шины»", url: "https://www.geely-motors.com/for-owners/technical-center/usermanual/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "tenet-t7", name: "Tenet T7", acc: "Tenet T7", ru: "Тенет Т7", big: true, match: [["тенет", "t7"], ["tenet", "t7"]],
    sizes: [s(225, 55, 18, undefined, "передний привод, по сайту марки"), s(225, 60, 18, undefined, "передний привод, по руководству"), s(225, 55, 19, undefined, "полный привод")],
    note: "Для переднеприводной T7 официальные источники расходятся: на сайте марки указан 225/55 R18, в руководстве к машине 225/60 R18. Смотрите на боковину своих шин и табличку на стойке двери, другой высоты не берите.",
    source: { title: "Шувалово-Моторс, официальный дилер Tenet: размеры шин по сайту и руководству", url: "https://tenet-shuvalovo.ru/tenet/news/zimnie-shiny-tenet-razmery-davlenie-datchiki/" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "все заводские размеры", front: 2.2, rear: 2.2 }],
      note: "Завод допускает отклонение в 0,1 бара. Отдельной зимней нормы в руководстве нет.",
      source: { title: "Шувалово-Моторс, официальный дилер Tenet: давление по руководству", url: "https://tenet-shuvalovo.ru/tenet/news/zimnie-shiny-tenet-razmery-davlenie-datchiki/" }, checked: "2026-12-24",
    },
  },
  {
    slug: "tenet-t4", name: "Tenet T4", acc: "Tenet T4", ru: "Тенет Т4", big: true, match: [["тенет", "t4"], ["tenet", "t4"], ["тенет", "t4l"], ["tenet", "t4l"]],
    sizes: [s(215, 65, 16, undefined, "механика"), s(215, 60, 17, undefined, "робот"), s(225, 60, 18, undefined, "T4L")],
    note: "Размер зависит от коробки передач и версии: T4 и T4L идут на разных шинах.",
    source: { title: "Шувалово-Моторс, официальный дилер Tenet: размеры шин T4 и T4L", url: "https://tenet-shuvalovo.ru/tenet/news/zimnie-shiny-tenet-razmery-davlenie-datchiki/" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "все заводские размеры", front: 2.2, rear: 2.2 }],
      note: "Одна норма для T4 и T4L. Отдельной зимней нормы в руководстве нет.",
      source: { title: "Шувалово-Моторс, официальный дилер Tenet: давление по руководству", url: "https://tenet-shuvalovo.ru/tenet/news/zimnie-shiny-tenet-razmery-davlenie-datchiki/" }, checked: "2026-12-24",
    },
  },
  {
    slug: "changan-uni-s", name: "Changan UNI-S", acc: "Changan UNI-S", ru: "Чанган Юни-С", big: true, match: [["юни", "с"], ["uni", "s"], ["юнис"], ["unis"]],
    sizes: [s(225, 60, 18), s(225, 55, 19)],
    note: "Размеры указаны для UNI-S нынешнего поколения. Для CS55 и CS55 Plus прежних лет они могут быть другими.",
    source: { title: "Официальный дилер Changan: характеристики UNI-S", url: "https://mag-motors.changanauto.ru/models/uni-s-gen4/" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "передний привод", front: 2.2, rear: 2.2, fullFront: 2.2, fullRear: 2.2 }, { label: "полный привод", front: 2.5, rear: 2.5, fullFront: 2.5, fullRear: 2.5 }],
      note: "Норма зависит от привода, а не от загрузки: у полноприводной машины давление выше.",
      source: { title: "Changan: руководство по эксплуатации UNI-S, раздел «Давление в шинах»", url: "https://uni-motors.ru/storage/model/manual/nC8BZ5pPmqJN5lVUmJS1lg6fB3pETobD0XAM8igM.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "chery-tiggo-7-pro-max", name: "Chery Tiggo 7 Pro Max", acc: "Chery Tiggo 7 Pro Max", ru: "Чери Тигго 7 Про Макс", big: true, match: [["тигго", "7", "макс"], ["тиго", "7", "макс"], ["tiggo", "7", "max"]],
    sizes: [s(225, 60, 18), s(225, 55, 19)],
    note: "На 18-дюймовых дисках размер тот же, что у Tiggo 7 Pro. Размер 225/55 R19 есть только у Max.",
    source: { title: "Chery: руководство по эксплуатации Tiggo 7 Pro Max, раздел «Диски колёс и шины»", url: "https://www.chery.ru/owners/support/manuals/" }, checked: "2026-12-25",
    pressure: {
      rows: [{ label: "225/60 R18 и 225/55 R19", front: 2.2, rear: 2.2 }],
      note: "Завод допускает отклонение в 0,1 бара. Норма указана для машины без груза, цифр для полной загрузки в руководстве нет.",
      source: { title: "Chery: руководство по эксплуатации Tiggo 7 Pro Max", url: "https://www.chery.ru/owners/support/manuals/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "chery-tiggo-4-pro", name: "Chery Tiggo 4 Pro", acc: "Chery Tiggo 4 Pro", ru: "Чери Тигго 4 Про", big: true, match: [["тигго", "4"], ["тиго", "4"], ["tiggo", "4"]],
    sizes: [s(215, 65, 16), s(215, 60, 17), s(215, 55, 18)],
    note: "Размеры указаны для Tiggo 4 Pro. У обычного Tiggo 4 прежних лет сверьтесь с табличкой в проёме двери водителя.",
    source: { title: "Chery: руководство по эксплуатации Tiggo 4 Pro, раздел «Диски колёс и шины»", url: "https://www.chery.ru/owners/support/manuals/" }, checked: "2026-12-25",
    pressure: {
      rows: [{ label: "215/65 R16, 215/60 R17 и 215/55 R18", front: 2.2, rear: 2.2 }],
      note: "Норма указана для машины без груза, цифр для полной загрузки в руководстве нет. Докатку качают сильнее, до 4,2 бар.",
      source: { title: "Chery: руководство по эксплуатации Tiggo 4 Pro", url: "https://www.chery.ru/owners/support/manuals/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "chery-tiggo-7-pro", name: "Chery Tiggo 7 Pro", acc: "Chery Tiggo 7 Pro", ru: "Чери Тигго 7 Про", big: true, match: [["тигго", "7"], ["тиго", "7"], ["tiggo", "7"]],
    sizes: [s(225, 65, 17), s(225, 60, 18)],
    note: "Размеры указаны для Tiggo 7 Pro. У Tiggo 7 Pro Max есть 19-дюймовая версия, для него своя страница.",
    source: { title: "Chery: характеристики Tiggo 7 Pro", url: "https://7pro.chery.ru/" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "225/65 R17 и 225/60 R18", front: 2.2, rear: 2.2 }],
      note: "Отдельных цифр для полной загрузки в руководстве нет.",
      source: { title: "Максимум, официальный дилер Chery: давление по моделям; руководство по эксплуатации Tiggo 7 Pro", url: "https://maximum-chery.ru/articles/davenie-shin/" }, checked: "2026-12-24",
    },
  },
  {
    slug: "chery-tiggo-8", name: "Chery Tiggo 8", acc: "Chery Tiggo 8", ru: "Чери Тигго 8", big: true, match: [["тигго", "8"], ["тиго", "8"], ["tiggo", "8"]],
    sizes: [s(225, 65, 17, undefined, "Tiggo 8"), s(235, 55, 18, undefined, "Tiggo 8 и Tiggo 8 Pro Max"), s(235, 50, 19, undefined, "Tiggo 8 Pro Max")],
    note: "Размер зависит от версии: 17-дюймовые шины указаны в руководстве к обычному Tiggo 8, 19-дюймовые ставят на Tiggo 8 Pro Max.",
    source: { title: "Chery: руководства по эксплуатации Tiggo 8 и Tiggo 8 Pro Max", url: "https://www.chery.ru/owners/support/manuals/" }, checked: "2026-12-25",
    pressure: {
      rows: [{ label: "все размеры Tiggo 8 и Tiggo 8 Pro Max", front: 2.3, rear: 2.3 }],
      note: "Норма одна для обеих версий и указана для машины без груза. Докатку качают сильнее, до 4,2 бар.",
      source: { title: "Chery: руководства по эксплуатации Tiggo 8 и Tiggo 8 Pro Max", url: "https://www.chery.ru/owners/support/manuals/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "voyah-free", name: "Voyah Free", acc: "Voyah Free", ru: "Воя Фри", big: true, match: [["voyah"], ["воях"], ["войя"], ["воя"]],
    sizes: [s(255, 45, 20), s(255, 50, 19)],
    note: "Машина тяжёлая, больше двух тонн, поэтому индекс нагрузки обязательно сверьте с табличкой.",
    source: { title: "Voyah: характеристики Free", url: "https://voyah.ru/voyah-free" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "255/45 R20", front: 2.5, rear: 2.5, fullFront: 2.8, fullRear: 2.9 }, { label: "255/50 R19", front: 2.4, rear: 2.4, fullFront: 2.6, fullRear: 2.7 }],
      note: "Обычной загрузкой завод считает до трёх человек, полной — четыре-пять человек с багажом. У обновлённой Free цифры могут отличаться.",
      source: { title: "Voyah: руководство пользователя Free, стр. 18", url: "https://voyah.ru/media/download/docs/6d3MMp__rukovodstvo-pol-zovatela-voyah-free.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "kia-rio", name: "Kia Rio", acc: "Kia Rio", ru: "Киа Рио", big: false, match: [["рио"], ["rio"]],
    sizes: [s(185, 65, 15), s(195, 55, 16)],
    note: "Размеры указаны для Rio последнего поколения. У Rio X на 16-дюймовых дисках стоит 195/60 R16.",
    source: { title: "Kia: комплектации Rio и рекомендованные размеры к дискам", url: "https://www.kia.ru/service/accessories/52910H0500/" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "185/65 R15 и 195/55 R16", front: 2.3, rear: 2.3, fullFront: 2.3, fullRear: 2.3 }],
      note: "Норма указана для последнего поколения, с 2017 года. У Rio 2011–2017 годов на тех же размерах 2,2 бара.",
      source: { title: "Kia: руководство по эксплуатации Rio, таблица шин и колёс", url: "https://primerka.site/blog/davlenie-v-shinah-kia-rio" }, checked: "2026-12-24",
    },
  },
  {
    slug: "kia-sportage", name: "Kia Sportage", acc: "Kia Sportage", ru: "Киа Спортейдж", big: true, match: [["спортейдж"], ["спортедж"], ["спортаж"], ["sportage"]],
    sizes: [s(235, 65, 17, 104, "нынешнее поколение"), s(235, 60, 18, 103, "нынешнее поколение"), s(235, 55, 19, 101, "нынешнее поколение"), s(215, 70, 16, undefined, "2018–2019 годы"), s(225, 60, 17, undefined, "2018–2019 годы"), s(245, 45, 19, undefined, "2018–2019 годы")],
    note: "У поколений Sportage разные размеры, хотя диски могут быть одного диаметра. Год выпуска машины есть в СТС.",
    source: { title: "Kia: технические характеристики Sportage", url: "https://www.kia.ru/models/sportage/properties/" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "нынешнее поколение, R17, R18 и R19", front: 2.4, rear: 2.4, fullFront: 2.4, fullRear: 2.4 }],
      note: "Цифры для нынешнего поколения. У машин 2018–2019 годов норма для полной загрузки в разных редакциях руководства отличается, поэтому смотрите табличку в проёме двери водителя.",
      source: { title: "Kia: руководство по эксплуатации Sportage, стр. 9-6", url: "https://cdn.kia.ru/aftersale-data/full_user_manual/full_user_manual_GYWD20222022.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "kia-sorento", name: "Kia Sorento", acc: "Kia Sorento", ru: "Киа Соренто", big: true, match: [["соренто"], ["сорент"], ["sorento"]],
    sizes: [s(235, 65, 17, 108), s(235, 60, 18, 107), s(235, 55, 19, 105), s(255, 45, 20, 105)],
    note: "Базовые версии идут на 17-дюймовых дисках, старшие на 18- и 19-дюймовых. Размер 255/45 R20 завод указывает в руководстве.",
    source: { title: "Kia: руководство по эксплуатации Sorento, стр. 8-7", url: "https://cdn.kia.ru/aftersale-data/full_user_manual/MQ4-2022.pdf" }, checked: "2026-12-27",
    pressure: {
      rows: [{ label: "R17, R18, R19 и R20", front: 2.4, rear: 2.4, fullFront: 2.55, fullRear: 2.75 }],
      note: "Норма одна для всех размеров. С полной загрузкой подкачивают все колёса, задние сильнее. Цифры для Sorento 2021–2022 годов, к Sorento Prime они не относятся.",
      source: { title: "Kia: руководство по эксплуатации Sorento, стр. 8-7", url: "https://cdn.kia.ru/aftersale-data/full_user_manual/MQ4-2022.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "hyundai-creta", name: "Hyundai Creta", acc: "Hyundai Creta", ru: "Хендай Крета", big: true, match: [["крет"], ["creta"]],
    sizes: [s(205, 65, 16), s(215, 60, 17, 96)],
    note: "Размер зависит от комплектации: 16-дюймовые колёса ставили на младшие, 17-дюймовые на старшие.",
    source: { title: "Hyundai: прайс-лист и руководство Creta", url: "https://www.configurator.hyundai.ru/price_list/New_Creta.pdf" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "205/65 R16 и 215/60 R17", front: 2.3, rear: 2.3, fullFront: 2.5, fullRear: 2.5 }],
      note: "Норма указана для первого поколения. Обычной загрузкой завод считает не больше трёх человек. Перед похолоданием он разрешает добавить 0,2 бара.",
      source: { title: "Hyundai: руководство по эксплуатации Creta, раздел 8", url: "https://www.hyundai.com/content/dam/hyundai/kz/ru/files/guide/creta_ru.pdf" }, checked: "2026-12-24",
    },
  },
  {
    slug: "hyundai-solaris", name: "Hyundai Solaris", acc: "Hyundai Solaris", ru: "Хендай Солярис", big: false, match: [["солярис"], ["solaris"]],
    sizes: [s(185, 65, 15), s(195, 55, 16)],
    note: "Размеры указаны для Solaris второго поколения. У первого могут быть и 14-дюймовые колёса, сверьтесь с табличкой.",
    source: { title: "Hyundai: прайс-листы Solaris", url: "https://www.configurator.hyundai.ru/price_list/SOLARIS.pdf" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "185/65 R15 и 195/55 R16", front: 2.3, rear: 2.3, fullFront: 2.3, fullRear: 2.3 }],
      note: "Норма указана для второго поколения и с нагрузкой не меняется. Перед похолоданием завод разрешает добавить 0,2 бара.",
      source: { title: "Hyundai: руководство по эксплуатации (на рынке Казахстана эта машина называется Accent), раздел 8", url: "https://www.hyundai.com/content/dam/hyundai/kz/ru/files/guide/accent_ru.pdf" }, checked: "2026-12-24",
    },
  },
  {
    slug: "hyundai-tucson", name: "Hyundai Tucson", acc: "Hyundai Tucson", ru: "Хендай Туксон", big: true, match: [["туксон"], ["туссан"], ["tucson"]],
    sizes: [s(225, 60, 17), s(245, 45, 19)],
    note: "Размеры указаны для Tucson, который продавали до смены поколения в 2021 году. У более новой машины сверьтесь с табличкой.",
    source: { title: "Hyundai: прайс-лист Tucson", url: "https://www.configurator.hyundai.ru/price_list/Tucson.pdf" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "225/60 R17 и 245/45 R19", front: 2.4, rear: 2.4 }],
      note: "Норма для обычной загрузки, до трёх человек. Для полной загрузки руководство даёт сзади разные цифры для Европы и остальных стран, поэтому смотрите табличку на своей машине.",
      source: { title: "Hyundai: руководство по эксплуатации Tucson 2019 года, стр. 8-5", url: "https://www.hyundai.gr/wp-content/uploads/2022/03/TucsonTLE-Owners-Manual-2019.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "renault-duster", name: "Renault Duster", acc: "Renault Duster", ru: "Рено Дастер", big: true, match: [["дастер"], ["duster"]],
    sizes: [s(215, 65, 16), s(215, 60, 17)],
    note: "Машины первого поколения шли на 16-дюймовых колёсах, 17-дюймовые появились у нового Duster.",
    source: { title: "Renault: брошюра нового Duster и прайс-лист 2020 года", url: "https://cdn.group.renault.com/ren/ru/newduster/pdf/new%20duster%20260x205.pdf.asset.pdf/df4ca15137.pdf" }, checked: "2026-12-24",
    pressure: {
      rows: [],
      note: "В руководстве Renault цифр нет: завод отсылает к наклейке, она видна при открытой двери водителя. С полной загрузкой или прицепом Renault просит добавить 0,2 бара.",
      source: { title: "Renault: руководство по эксплуатации Duster", url: "https://cdn.group.renault.com/ren/ru/manuals/NU_1271-RUS_Renault-DUSTER.pdf.asset.pdf/8d5496381b.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "skoda-octavia", name: "Skoda Octavia", acc: "Skoda Octavia", ru: "Шкода Октавия", big: false, match: [["октави"], ["octavia"]],
    sizes: [s(195, 65, 15), s(205, 55, 16), s(225, 45, 17)],
    note: "Размеры указаны для Octavia A7. Для других поколений и версий RS и Scout посмотрите табличку.",
    source: { title: "Skoda: технические характеристики Octavia A7", url: "https://www.skoda-avto.ru/models/new-octavia/pages/specifications.aspx" }, checked: "2026-12-24",
    pressure: {
      rows: [],
      note: "В руководстве Skoda цифр нет: завод отсылает к наклейке с давлением на самой машине. Норма там своя для половинной и полной загрузки.",
      source: { title: "Skoda: руководство по эксплуатации Octavia A7 2017 года", url: "https://dbauto.ru/manual/instrukcziya-skoda-octavia-iii-a7-2017/view-page-292/" }, checked: "2026-12-27",
    },
  },
  {
    slug: "skoda-rapid", name: "Skoda Rapid", acc: "Skoda Rapid", ru: "Шкода Рапид", big: false, match: [["рапид"], ["rapid"]],
    sizes: [s(185, 60, 15), s(215, 45, 16), s(175, 70, 14)],
    note: "Размеры указаны для Rapid первого российского поколения. У отдельных серий на 16-дюймовых дисках стоит 195/55 R16.",
    source: { title: "Skoda: технические характеристики Rapid", url: "https://www.skoda-avto.ru/models/rapid_old/pricelist" }, checked: "2026-12-24",
    pressure: {
      rows: [],
      note: "В руководстве Skoda цифр нет: завод отсылает к наклейке с давлением на самой машине. Норма там своя для половинной и полной загрузки.",
      source: { title: "Skoda: руководство по эксплуатации Rapid 2017 года", url: "https://dbauto.ru/manual/instrukcziya-skoda-rapid-2017/view-page-213/" }, checked: "2026-12-27",
    },
  },
  {
    slug: "geely-atlas", name: "Geely Atlas", acc: "Geely Atlas", ru: "Джили Атлас", big: true, match: [["джили", "атлас"], ["geely", "atlas"]],
    sizes: [s(235, 55, 18), s(235, 50, 19), s(245, 45, 20)],
    note: "Размеры указаны для Atlas нового поколения, который продают с 2024 года. У Atlas и Atlas Pro прежних лет колёса другие, сверьтесь с табличкой.",
    source: { title: "Geely: руководство по эксплуатации Atlas, раздел «Параметры шин»", url: "https://www.geely-motors.com/for-owners/technical-center/usermanual/" }, checked: "2026-12-25",
    pressure: {
      rows: [{ label: "R18, R19 и R20", front: 2.3, rear: 2.3 }],
      note: "Норма одна для всех трёх размеров. Отдельных цифр для полной загрузки в руководстве нет. Докатку качают сильнее, до 4,2 бар.",
      source: { title: "Geely: руководство по эксплуатации Atlas, раздел «Параметры шин»", url: "https://www.geely-motors.com/for-owners/technical-center/usermanual/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "geely-coolray", name: "Geely Coolray", acc: "Geely Coolray", ru: "Джили Кулрей", big: true, match: [["кулрей"], ["кулрэй"], ["coolray"]],
    sizes: [s(215, 60, 17), s(215, 55, 18)],
    note: "Какой из двух размеров стоит на вашей машине, зависит от комплектации.",
    source: { title: "Geely: руководство по эксплуатации Coolray и брошюра модели", url: "https://www.geely-motors.com/for-owners/technical-center/usermanual/" }, checked: "2026-12-25",
    pressure: {
      rows: [{ label: "215/60 R17 и 215/55 R18", front: 2.3, rear: 2.3, fullFront: 2.5, fullRear: 2.5 }],
      note: "Норма из руководства к обновлённому Coolray. У первых машин в руководстве было 2,2 бар, поэтому на Coolray прежних лет смотрите табличку на стойке кузова.",
      source: { title: "Geely: руководство по эксплуатации Coolray (SX11-A5)", url: "https://www.geely-motors.com/for-owners/technical-center/usermanual/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "geely-cityray", name: "Geely Cityray", acc: "Geely Cityray", ru: "Джили Ситирей", big: true, match: [["ситирей"], ["ситирэй"], ["cityray"]],
    sizes: [s(225, 55, 18), s(235, 45, 19)],
    note: "Завод допускает оба размера. Какой стоит на вашей машине, видно на боковине шины.",
    source: { title: "Geely: руководство по эксплуатации Cityray, раздел «Параметры шин»", url: "https://www.geely-motors.com/for-owners/technical-center/usermanual/" }, checked: "2026-12-25",
    pressure: {
      rows: [{ label: "225/55 R18 и 235/45 R19", front: 2.3, rear: 2.3 }],
      note: "Норма одна для обоих размеров. Отдельных цифр для полной загрузки в руководстве нет. Докатку качают сильнее, до 4,2 бар.",
      source: { title: "Geely: руководство по эксплуатации Cityray, раздел «Параметры шин»", url: "https://www.geely-motors.com/for-owners/technical-center/usermanual/" }, checked: "2026-12-25",
    },
  },
  {
    slug: "renault-logan", name: "Renault Logan", acc: "Renault Logan", ru: "Рено Логан", big: false, match: [["логан"], ["logan"]],
    sizes: [s(185, 65, 15)],
    note: "Размер указан для Logan второго поколения. Машины первого поколения могли идти и на 14-дюймовых колёсах, сверьтесь с табличкой.",
    source: { title: "Renault: прайс-лист Logan 2022 года", url: "https://cdn.group.renault.com/ren/ru/pricelist-2022/04/logan2022.pdf" }, checked: "2026-12-24",
    pressure: {
      rows: [],
      note: "В руководстве Renault цифр нет: завод отсылает к наклейке, она видна при открытой двери водителя. С полной загрузкой или прицепом Renault просит добавить 0,2 бара.",
      source: { title: "Renault: руководство по эксплуатации Logan и Sandero", url: "https://cdn.group.renault.com/ren/ru/manuals/NU_1232-8_X52Ph2_RUS_999109042S-Preview(1)_compressed.pdf.asset.pdf/f12d5079d1.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "renault-arkana", name: "Renault Arkana", acc: "Renault Arkana", ru: "Рено Аркана", big: true, match: [["аркан"], ["arkana"]],
    sizes: [s(215, 60, 17)],
    note: "Рисунок дисков у версий разный, а размер шин один.",
    source: { title: "Renault: брошюра Arkana", url: "https://cdn.group.renault.com/ren/ru/arkana/renault_ARKANA_book-260x205-apr2021.pdf" }, checked: "2026-12-24",
    pressure: {
      rows: [],
      note: "В руководстве Renault цифр нет: завод отсылает к наклейке, она видна при открытой двери водителя. С полной загрузкой или прицепом Renault просит добавить 0,2 бара.",
      source: { title: "Renault: руководство по эксплуатации Arkana", url: "https://cdn.group.renault.com/ren/ru/manuals/Arcana_NU_1237-3_LJC_RUS_Renault_3435_999102909S-PM_compressed.pdf.asset.pdf/70f6fb756a.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "nissan-qashqai", name: "Nissan Qashqai", acc: "Nissan Qashqai", ru: "Ниссан Кашкай", big: true, match: [["кашка"], ["qashqai"]],
    sizes: [s(215, 65, 16, 98), s(215, 60, 17, 96), s(215, 55, 18, 99), s(225, 45, 19, 96)],
    note: "Размер зависит от комплектации: у XE колёса 16 дюймов, у самой дорогой LE Top — 19.",
    source: { title: "Nissan: комплектации Qashqai", url: "https://www.nissan.ru/vehicles/new-vehicles/qashqai-2021/price-specifications.html" }, checked: "2026-12-24",
    pressure: {
      rows: [],
      note: "В руководстве к Qashqai цифр нет: завод отсылает к табличке на средней стойке кузова, в проёме двери водителя.",
      source: { title: "Nissan: руководство по эксплуатации Qashqai 2021 года, стр. 364 и 376", url: "https://www-europe.nissan-cdn.net/content/dam/Nissan/ru/brochures/Documents/Manual_Qashqai_2021.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "nissan-x-trail", name: "Nissan X-Trail", acc: "Nissan X-Trail", ru: "Ниссан Х-Трейл", big: true, match: [["трейл"], ["trail"]],
    sizes: [s(225, 65, 17), s(225, 60, 18), s(225, 55, 19)],
    note: "Базовая версия идёт на 17-дюймовых колёсах, LE Top на 19-дюймовых.",
    source: { title: "Nissan: комплектации X-Trail", url: "https://www.nissan.ru/vehicles/new-vehicles/x-trail/price-specifications.html" }, checked: "2026-12-24",
    pressure: {
      rows: [],
      note: "В руководстве к X-Trail цифр нет: завод отсылает к табличке на средней стойке кузова, в проёме двери водителя.",
      source: { title: "Nissan: руководство по эксплуатации X-Trail 2021 года", url: "https://www-europe.nissan-cdn.net/content/dam/Nissan/ru/brochures/Documents/Manual_X-Trail_2021.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "mazda-cx-5", name: "Mazda CX-5", acc: "Mazda CX-5", ru: "Мазда СХ-5", big: true, match: [["мазд", "cx5"], ["мазд", "cx"], ["мазд", "сх"], ["mazda", "cx"], ["mazda", "cx5"], ["cx5"]],
    sizes: [s(225, 65, 17, 102), s(225, 55, 19, 99)],
    note: "Оба размера завод разрешает и для зимних шин.",
    source: { title: "Mazda: руководство по эксплуатации CX-5", url: "https://owners-manual.mazda.com/gen/en/cx-5/cx-5_8gj1ee18b/contents/10020109.html" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "225/65 R17, летние", front: 2.3, rear: 2.3, fullFront: 2.6, fullRear: 2.8 }, { label: "225/65 R17, зимние", front: 2.3, rear: 2.5, fullFront: 2.6, fullRear: 3.0 }, { label: "225/55 R19, летние", front: 2.5, rear: 2.5, fullFront: 2.6, fullRear: 2.9 }, { label: "225/55 R19, зимние", front: 2.5, rear: 2.7, fullFront: 2.6, fullRear: 3.1 }],
      note: "У CX-5 зимняя норма своя: задние колёса качают сильнее, чем на летних шинах. Обычной загрузкой завод считает до трёх человек.",
      source: { title: "Mazda: руководство по эксплуатации CX-5", url: "https://owners-manual.mazda.com/gen/en/cx-5/cx-5_8gj1ee18b/contents/10020109.html" }, checked: "2026-12-24",
    },
  },
  {
    slug: "mazda-6", name: "Mazda 6", acc: "Mazda 6", ru: "Мазда 6", big: false, match: [["мазд", "6"], ["mazda", "6"], ["mazda6"], ["мазда6"]],
    sizes: [s(225, 55, 17), s(225, 45, 19)],
    note: "На сайте марки не сказано, к каким годам выпуска относятся эти размеры, поэтому сверьте свой с табличкой в проёме двери.",
    source: { title: "Mazda: размер колёс Mazda 6", url: "https://www.mazda.ru/mazda_world/blog/mazda-6-dvij-komplektas-i-hodovie/" }, checked: "2026-12-27",
  },
  {
    slug: "toyota-rav4", name: "Toyota RAV4", acc: "Toyota RAV4", ru: "Тойота Рав 4", big: true, match: [["рав"], ["рав4"], ["rav4"], ["rav", "4"]],
    sizes: [s(225, 65, 17, 102), s(225, 60, 18, 100), s(235, 55, 19, 101)],
    note: "Размеры указаны для RAV4, который продавали с 2019 года. Для прежних поколений посмотрите табличку.",
    source: { title: "Toyota: прайс-лист RAV4", url: "https://www.toyota.ru/media-show-pdf/rav4_pricelist.pdf?slug=vTvt2M__rav4-pricelist.pdf" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "R17, R18 и R19", front: 2.3, rear: 2.3 }],
      note: "Норма одна для всех трёх размеров, отдельных цифр для полной загрузки в руководстве нет. С прицепом завод добавляет 0,2 бара. Данные для бензинового RAV4, у гибрида сверьтесь с табличкой.",
      source: { title: "Toyota: руководство для владельца RAV4, стр. 749–750", url: "https://www.toyota.ru/media/download/docs/8x8zsc__pz49x-42d20-ru-webview-lr-tcm-3020-1770432.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "toyota-camry", name: "Toyota Camry", acc: "Toyota Camry", ru: "Тойота Камри", big: false, match: [["камри"], ["кэмри"], ["camry"]],
    sizes: [s(205, 65, 16, 95), s(215, 55, 17, 94), s(235, 45, 18, 94)],
    note: "Размеры указаны для Camry в кузове XV70. Для других поколений посмотрите табличку в проёме двери.",
    source: { title: "Toyota: руководство для владельца Camry, стр. 723–724", url: "https://www.toyota.ru/media/download/docs/czChub__pz49x-33f03-ru-webview-lr-new-tcm-3020-1327289.pdf" }, checked: "2026-12-27",
    pressure: {
      rows: [{ label: "R16, R17 и R18", front: 2.4, rear: 2.4 }],
      note: "Норма для разрешённых в России скоростей. Отдельных цифр для полной загрузки в руководстве нет.",
      source: { title: "Toyota: руководство для владельца Camry, стр. 723–724", url: "https://www.toyota.ru/media/download/docs/czChub__pz49x-33f03-ru-webview-lr-new-tcm-3020-1327289.pdf" }, checked: "2026-12-27",
    },
  },
  {
    slug: "ford-focus", name: "Ford Focus", acc: "Ford Focus", ru: "Форд Фокус", big: false, match: [["форд", "фокус"], ["ford", "focus"]],
    sizes: [s(195, 65, 15), s(205, 55, 16), s(205, 50, 17)],
    note: "Размеры указаны для Focus второго поколения. У третьего поколения и у версии ST стоят другие шины, сверьтесь с табличкой.",
    source: { title: "Ford: руководство по эксплуатации Focus", url: "https://www.fordservicecontent.com/Ford_Content/vdirsnet/OwnerManual/Home/Content?variantid=1210&languageCode=en&countryCode=USA&Uid=G951993&ProcUid=G876487&userMarket=USA&div=f&vFilteringEnabled=False&buildtype=web" }, checked: "2026-12-24",
    pressure: {
      rows: [{ label: "195/65 R15", front: 2.1, rear: 2.3, fullFront: 2.4, fullRear: 2.8 }, { label: "205/55 R16, бензин", front: 2.1, rear: 2.3, fullFront: 2.4, fullRear: 2.8 }, { label: "205/55 R16, дизель", front: 2.3, rear: 2.3, fullFront: 2.4, fullRear: 2.8 }, { label: "205/50 R17", front: 2.3, rear: 2.3, fullFront: 2.5, fullRear: 2.8 }],
      note: "Нормы для Focus второго поколения при скорости до 160 км/ч. У версий ST и RS, кабриолета и Focus третьего поколения они другие.",
      source: { title: "Ford: руководство по эксплуатации Focus", url: "https://www.fordservicecontent.com/Ford_Content/vdirsnet/OwnerManual/Home/Content?variantid=1210&languageCode=en&countryCode=USA&Uid=G951993&ProcUid=G876487&userMarket=USA&div=f&vFilteringEnabled=False&buildtype=web" }, checked: "2026-12-27",
    },
  },
];

/** 2.2 → «2,2», 2.55 → «2,55» */
export const bar = (n: number) => n.toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
/** «2,0 спереди и 2,2 сзади» или «2,2 на всех колёсах» */
const axles = (f: number, r: number) => (f === r ? `${bar(f)} бар на всех колёсах` : `${bar(f)} бар спереди и ${bar(r)} бар сзади`);
/** Норма одной фразой — для короткого ответа; null — в руководстве цифр нет или мы их не проверяли */
export function pressureText(c: Pick<Car, "pressure">): string | null {
  const rows = c.pressure?.rows ?? [];
  if (!rows.length) return null;
  return rows.map((r) => {
    const full = r.fullFront === undefined || r.fullRear === undefined ? "" : r.fullFront === r.front && r.fullRear === r.rear ? ", при полной загрузке столько же" : `, при полной загрузке ${axles(r.fullFront, r.fullRear)}`;
    return `${rows.length > 1 ? `${r.label}: ` : ""}${axles(r.front, r.rear)}${full}`;
  }).join("; ");
}

export const CARS_PATH = "/shiny/na-avto/";
export const carPath = (c: Pick<Car, "slug">) => `${CARS_PATH}${c.slug}/`;
export const findCar = (slug: string) => CARS.find((c) => c.slug === slug) ?? null;

/**
 * Страница марки: /shiny/na-avto/haval/ — чаще ищут «шины на ниву», «шины на хавал», а не модель (Вордстат 24.12, Петербург и область).
 * Только марки, у которых есть хотя бы две проверенные машины: с одной страница повторяла бы страницу машины.
 */
export interface Make {
  slug: string;
  name: string;
  /** «шины на …» */
  acc: string;
  ru: string;
  /** начало адреса машин этой марки */
  prefix: string;
  /** слова из поиска */
  match: RegExp;
  /** чем отличаются размеры у машин марки; каждый размер в тексте есть в списке выше (проверяет тест) */
  about: string;
}
export const MAKES: Make[] = [
  {
    // выше LADA: «лада нива» — это Нива
    slug: "niva", name: "Нива", acc: "Ниву", ru: "Нива", prefix: "lada-niva-", match: /^(нив[аеуы]|niva)$/,
    about: "Нивой называют две разные машины. Niva Legend раньше называлась LADA 4×4, у неё узкие и высокие шины: 185/75 R16 или 175/80 R16. Niva Travel раньше продавали как Chevrolet Niva, ей нужны шины шире: 205/70 R15, 205/75 R15 или 215/65 R16. Общих размеров в заводских списках нет, поэтому сначала проверьте, какая Нива у вас.",
  },
  {
    slug: "lada", name: "LADA", acc: "Ладу", ru: "Лада", prefix: "lada-", match: /^(лад[аеуы]|lada)$/,
    about: "Один и тот же диаметр у разных моделей LADA не значит одну и ту же шину. На 15-дюймовых дисках Vesta и Largus ездят на 185/65 R15, Granta на 185/55 R15, а Niva Travel на 205/70 R15. У Vesta SW Cross шины шире, чем у обычной.",
  },
  {
    slug: "haval", name: "Haval", acc: "Хавал", ru: "Хавал", prefix: "haval-", match: /^(хавал|хавейл|haval)$/,
    about: "Диаметра для выбора мало: на 18-дюймовых дисках у Jolion шины 225/55 R18, у F7 — 225/60 R18, у Dargo и H7 — 235/65 R18. Высота у них разная, и с одной модели на другую их не переставить.",
  },
  {
    slug: "kia", name: "Kia", acc: "Киа", ru: "Киа", prefix: "kia-", match: /^(ки[ая]|kia)$/,
    about: "Для Rio нужны легковые шины 185/65 R15 или 195/55 R16. Sorento и нынешний Sportage ездят на одинаковых размерах, например 235/65 R17. У Sportage 2018–2019 годов на тех же 17 дюймах стоит другая шина, 225/60 R17.",
  },
  {
    slug: "hyundai", name: "Hyundai", acc: "Хендай", ru: "Хендай", prefix: "hyundai-", match: /^(хенда[йи]|хундай|хюндай|hyundai)$/,
    about: "У Solaris легковые размеры: 185/65 R15 и 195/55 R16. У Creta и Tucson на 17-дюймовых дисках шины похожи, но не одинаковы: 215/60 R17 и 225/60 R17.",
  },
  {
    slug: "skoda", name: "Skoda", acc: "Шкоду", ru: "Шкода", prefix: "skoda-", match: /^(шкод[аеуы]|skoda)$/,
    about: "У Octavia A7 и Rapid шины разные даже на одинаковых дисках: на 15 дюймах это 195/65 R15 и 185/60 R15, на 16 дюймах 205/55 R16 и 215/45 R16.",
  },
  {
    slug: "chery", name: "Chery", acc: "Чери", ru: "Чери", prefix: "chery-", match: /^(чери|chery)$/,
    about: "У Tiggo 7 Pro и Tiggo 8 на 18-дюймовых дисках разные шины: 225/60 R18 и 235/55 R18. У Pro Max есть и 19-дюймовые версии, поэтому сверяйтесь с полным названием машины. Самый маленький из них Tiggo 4 Pro: у него шины шириной 215.",
  },
  {
    slug: "renault", name: "Renault", acc: "Рено", ru: "Рено", prefix: "renault-", match: /^(рено|renault)$/,
    about: "Logan ездит на легковых шинах 185/65 R15, Duster и Arkana на шинах для кроссоверов. На 17-дюймовых дисках у Duster и Arkana размер один, 215/60 R17, а на 16-дюймовых у Duster 215/65 R16.",
  },
  {
    slug: "nissan", name: "Nissan", acc: "Ниссан", ru: "Ниссан", prefix: "nissan-", match: /^(ниссан|nissan)$/,
    about: "У Qashqai и X-Trail размеры не совпадают даже на одинаковых дисках: на 17 дюймах это 215/60 R17 и 225/65 R17, на 18 дюймах 215/55 R18 и 225/60 R18.",
  },
  {
    slug: "toyota", name: "Toyota", acc: "Тойоту", ru: "Тойота", prefix: "toyota-", match: /^(тойот[аеуы]|toyota)$/,
    about: "На 17-дюймовых дисках у RAV4 шины 225/65 R17, у Camry 215/55 R17: они ниже и рассчитаны на легковую машину. Переставить комплект с одной на другую не получится.",
  },
  {
    slug: "mazda", name: "Mazda", acc: "Мазду", ru: "Мазда", prefix: "mazda-", match: /^(мазд[аеуы]|mazda)$/,
    about: "На 19-дюймовых дисках у CX-5 шины 225/55 R19, у Mazda 6 ниже: 225/45 R19. На 17 дюймах разница та же: 225/65 R17 и 225/55 R17. Ширина совпадает, а высота нет, поэтому между машинами их не переставить.",
  },
  {
    slug: "geely", name: "Geely", acc: "Джили", ru: "Джили", prefix: "geely-", match: /^(джили|geely)$/,
    about: "На 19-дюймовых дисках у Monjaro и нового Atlas один размер, 235/50 R19. Старшие версии Monjaro идут на 245/45 R20, а Cityray на 225/55 R18. Coolray меньше остальных: у него 215/60 R17 или 215/55 R18.",
  },
];
export const makePath = (m: Pick<Make, "slug">) => `${CARS_PATH}${m.slug}/`;
export const findMake = (slug: string) => MAKES.find((m) => m.slug === slug) ?? null;
export const makeCars = (m: Pick<Make, "prefix">) => CARS.filter((c) => c.slug.startsWith(m.prefix));
export const makeOf = (c: Pick<Car, "slug">) => MAKES.find((m) => c.slug.startsWith(m.prefix)) ?? null;

export interface MakeSizeRow { size: CarSize; cars: string[]; row: CarRow }
/**
 * Самый недорогой комплект в каждом размере марки: шипы и липучка — отдельными строками.
 * Размер общий у нескольких машин — берём самый высокий заводской индекс нагрузки и монтаж большой машины, чтобы цена подошла всем.
 */
export function makeRows(p: Prices, cars: Car[], season: Tire["season"], list?: Tire[]): MakeSizeRow[] {
  const sizes = new Map<string, { size: CarSize; cars: string[]; big: boolean }>();
  for (const c of cars) for (const x of c.sizes) {
    const key = `${x.width}/${x.profile}/${x.diameter}`;
    const was = sizes.get(key);
    const load = Math.max(x.load ?? 0, was?.size.load ?? 0) || undefined;
    sizes.set(key, { size: { width: x.width, profile: x.profile, diameter: x.diameter, load }, cars: [...(was?.cars ?? []), c.name], big: c.big || !!was?.big });
  }
  return [...sizes.values()]
    .sort((a, b) => a.size.diameter - b.size.diameter || a.size.width - b.size.width || b.size.profile - a.size.profile)
    .flatMap(({ size, cars: names, big }) => {
      const items = carTires(size, list).filter((t) => t.season === season && !t.runflat);
      return [items.filter((t) => t.studded), items.filter((t) => !t.studded)]
        .flatMap((group) => carRows(p, { big }, group).slice(0, 1))
        .filter((row) => row.set !== null)
        .map((row) => ({ size, cars: names, row }));
    });
}

/** Шины этого размера, которые подходят по нагрузке. Лёгкогрузовые (C) не предлагаем: это шины для другого класса машин */
export function carTires(size: CarSize, list?: Tire[]): Tire[] {
  const f = { width: size.width, profile: size.profile, diameter: size.diameter };
  return applyFilter(f, list).filter((t) => !isLightTruck(t) && (!size.load || parseInt(t.loadIndex, 10) >= size.load));
}

export interface CarRow { key: string; href: string; label: string; note: string; price: number; set: number | null; qty: number }

/** По строке на модель: сначала сезон покупки, внутри — от дешёвого комплекта. Монтаж — по таблице прайса для этой машины */
export function carRows(p: Prices, car: Pick<Car, "big">, items: Tire[], now = new Date()): CarRow[] {
  const rows = new Map<string, CarRow>();
  const season = new Map<string, Season>();
  for (const t of items) {
    const kind = [t.season === "winter" ? (t.studded ? "с шипами" : "липучка") : t.season === "summer" ? "летняя" : "всесезонная", t.runflat ? "RunFlat" : ""].filter(Boolean).join(", ");
    const key = `${t.brandSlug}/${modelSlug(t.brand, t.model)}/${kind}`;
    const set = totalQty(t) >= 4 ? 4 * (t.price + wheelFull(p, wheelKind(t, car.big), t.diameter)) : null;
    const row: CarRow = { key, href: modelPath(t.brandSlug, t.brand, t.model), label: `${t.brand} ${lineName(t.brand, lineOf(t.model))}`, note: kind, price: t.price, set, qty: totalQty(t) };
    season.set(key, t.season);
    const was = rows.get(key);
    if (!was || cmp(row, was) < 0) rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => seasonRank(season.get(a.key)!, now) - seasonRank(season.get(b.key)!, now) || cmp(a, b));
}
const cmp = (a: CarRow, b: CarRow) => (a.set === null ? 1 : 0) - (b.set === null ? 1 : 0) || (a.set ?? a.price) - (b.set ?? b.price);

const LATIN: Record<string, string> = { х: "x", н: "h", м: "m", т: "t", ф: "f", с: "c" };
const OTHER_MAKES = /^(тенет|tenet|белджи|belgee|чанган|changan|мазд[аеуы]|mazda|форд|ford)$/;
/** Машина в строке поиска: «шины на весту», «нива тревел». Просто «нива» или «хавал» — страница марки, а марка с одной машиной — весь раздел */
export function carLanding(tokens: string[]): string | null {
  // Газель и другие фургоны ездят на шинах C — для них есть своя страница
  if (tokens.some((t) => /^(газел|gazel)/.test(t))) return "/shiny/legkogruzovye/";
  // «х50», «м6», «ф7» пишут и кириллицей; короткое слово и индекс модели — только целиком, длинное — по началу
  const all = [...tokens, ...tokens.filter((t) => /\d/.test(t)).map((t) => t.replace(/[хнмтфс]/g, (c) => LATIN[c]))];
  const has = (stem: string) => all.some((t) => (/\d/.test(stem) || stem.length < 3 ? t === stem : t.startsWith(stem)));
  const car = CARS.find((c) => c.match.some((stems) => stems.every(has)));
  if (car) return carPath(car);
  const make = MAKES.find((m) => tokens.some((t) => m.match.test(t)));
  if (make) return makePath(make);
  return tokens.some((t) => OTHER_MAKES.test(t)) ? CARS_PATH : null;
}

/** Машины, на которые завод ставит этот размер, — для страницы размера. Индекс нагрузки проверяется на странице машины */
export const carsWithSize = (f: { width?: number; profile?: number; diameter?: number }): Car[] =>
  f.width ? CARS.filter((c) => c.sizes.some((x) => x.width === f.width && x.profile === f.profile && x.diameter === f.diameter)) : [];
