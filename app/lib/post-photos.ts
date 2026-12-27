import { createHash } from "node:crypto";
import type { Article } from "./content";

/**
 * Настоящие фото для постов (владелец 26.12: рисованные картинки «неинтересные», нужны реальные снимки). Unsplash, лицензия
 * разрешает бизнесу бесплатно; список с адресом каждого снимка — tools/stock/photos.txt, файлы скачивает tools/stock/get.sh в data/stock.
 * На страницах статей — те же снимки, обрезка 16:9: public/img/stock.
 * Это снимки «по теме»: в подписях не выдаём их за наши точки и наш товар. Летним темам — без снега.
 */
export const STOCK = [
  "balansirovka", "bokovina", "bolt-nasadka", "bu-kucha", "bu-stopka", "cepi", "disk-hrom", "disk-serebro", "disk-spicy", "diski-polki", "doroga-zima", "dozhd-avto", "dozhd-noch", "dozhd-steklo", "drift", "elektro", "fary-sneg", "gaykovert", "glubinomer", "gorod-fonar", "gorod-noch", "gorod-sneg",
  "jeep-sneg", "klyuch", "klyuch-2", "koleso-perchatki", "kucha", "led", "les-fary", "luzha", "masterskaya", "montazh-ruki", "moyka", "moyka-2", "parkovka-sneg", "protektor-leto", "protektor-makro", "protektor-ship", "protektor-sneg", "razmer", "rul",
  "shchetka", "sledy-koleso", "sledy-sneg", "spb-isaakiy", "spb-kanal", "spb-sneg", "spustilo", "spustilo-2", "stanok", "staraya", "stopka", "stopka-disk", "trassa-zima", "vesna", "yama", "zamena-kolesa", "zimnyaya",
] as const;
export type Stock = (typeof STOCK)[number];

const SHOP: Stock[] = ["stanok", "montazh-ruki", "koleso-perchatki", "gaykovert", "balansirovka", "masterskaya"];
const CITY: Stock[] = ["gorod-sneg", "gorod-noch", "fary-sneg", "spb-sneg", "gorod-fonar", "parkovka-sneg"];
const ROAD: Stock[] = ["doroga-zima", "trassa-zima", "sledy-sneg", "les-fary", "led"];
const WINTER: Stock[] = ["zimnyaya", "protektor-sneg", "sledy-koleso", "sledy-sneg", "fary-sneg"];
const RAIN: Stock[] = ["dozhd-avto", "dozhd-noch", "dozhd-steklo"];
const SUMMER: Stock[] = ["protektor-leto", "protektor-makro", "dozhd-avto", "razmer"];
const TYRES: Stock[] = ["stopka", "stopka-disk", "protektor-makro", "bokovina"];

/** От частного к общему: первое совпадение по заголовку */
const RULES: [RegExp, Stock[]][] = [
  [/штраф/i, ["sledy-sneg", "gorod-sneg", "protektor-leto"]], [/тянет вправо/i, ["rul", "spustilo-2", "protektor-leto"]], [/ступиц/i, ["klyuch-2", "bolt-nasadka", "zamena-kolesa"]], [/проставк|разболтовк/i, ["disk-serebro", "disk-spicy", "disk-hrom"]], [/разбортир/i, ["stanok", "montazh-ruki"]], [/АТ и МТ/i, ["protektor-ship", "jeep-sneg", "spustilo"]], [/на трассе и с полной/i, ["rul", "protektor-leto", "dozhd-avto"]], [/перевезти кол/i, ["stopka-disk", "stopka", "masterskaya"]], [/знак «шипы/i, ["fary-sneg", "gorod-noch", "gorod-sneg"]], [/из чего делают/i, ["protektor-makro", "kucha", "stopka"]],
  [/аквапланир/i, RAIN], [/цеп[иь]|браслет/i, ["cepi", "sledy-sneg", "les-fary"]], [/электромобил/i, ["elektro", "protektor-leto", "gorod-noch"]],
  [/чернител|уход за шинами/i, ["shchetka", "moyka-2", "moyka"]], [/реагент|отмыть/i, ["moyka", "moyka-2", "gorod-sneg"]],
  [/застрял/i, ["jeep-sneg", "protektor-sneg", "sledy-koleso"]], [/занос/i, ["drift", "sledy-sneg", "led"]], [/на льду|гололёд|тормозной/i, ["led", "sledy-sneg", "gorod-fonar", "doroga-zima"]],
  [/каш[аеу] на дорог/i, ["gorod-sneg", "doroga-zima", "yama"]], [/летней резине зимой/i, ["sledy-sneg", "protektor-leto", "gorod-noch"]], [/отличить зимнюю/i, ["zimnyaya", "protektor-leto"]],
  [/m\+s|снежинк/i, ["zimnyaya", "protektor-sneg", "sledy-sneg"]], [/летом/i, ["protektor-makro", "dozhd-avto", "protektor-leto"]], [/зимние на летние|менять зимние|летнюю резину/i, ["vesna", "protektor-leto", "stopka-disk"]],
  [/для кроссовера.*дач|летние шины для кроссовера/i, ["protektor-makro", "protektor-leto", "dozhd-avto"]], [/летн/i, SUMMER], [/ям[ыа] /i, ["yama", "vesna", "spustilo-2"]],
  [/прикип/i, ["klyuch-2", "zamena-kolesa", "gaykovert"]], [/поменять колесо/i, ["zamena-kolesa", "klyuch", "klyuch-2"]], [/докатк|запаск/i, ["zamena-kolesa", "spustilo", "klyuch"]], [/затяжк|гайк|гаек|секретк|болт/i, ["klyuch-2", "bolt-nasadka", "gaykovert", "klyuch"]],
  [/после шиномонтажа: протяжка|проверить после/i, ["bolt-nasadka", "gaykovert", "klyuch-2"]], [/бу шин/i, ["bu-stopka", "bu-kucha", "staraya"]], [/сдать старые/i, ["bu-kucha", "kucha", "bu-stopka"]],
  [/трещин|срок службы|пять признаков/i, ["staraya", "bu-stopka", "glubinomer"]], [/год выпуска/i, ["bokovina", "stopka", "razmer"]], [/глубин/i, ["glubinomer", "protektor-makro"]], [/неравномерн/i, ["bu-stopka", "protektor-leto", "glubinomer"]],
  [/прокол|пробило|спускает|спущенн|герметик|вулканиз|порез|грыж|runflat|камерн/i, ["spustilo-2", "spustilo", "stanok", "montazh-ruki", "koleso-perchatki"]],
  [/давлен|качать|азот|подкачать|ниппел/i, ["spustilo-2", "zimnyaya", "bokovina", "parkovka-sneg"]], [/балансиров|вибрир/i, ["balansirovka", "koleso-perchatki", "disk-spicy", "rul"]], [/развал/i, ["rul", "koleso-perchatki", "gaykovert"]],
  [/диск|et, pcd|центровоч/i, ["disk-spicy", "diski-polki", "stopka-disk", "disk-serebro", "disk-hrom"]], [/размер|маркировк|индекс|xl на шинах|профил|ширин/i, ["razmer", "bokovina", "protektor-makro", "stopka-disk"]],
  [/шиномонтаж|перебортов|переобуть|монтаж своих|перестанов|замены колёс/i, SHOP], [/храни/i, ["stopka-disk", "stopka", "masterskaya"]], [/направленн|асимметричн/i, ["protektor-makro", "protektor-ship", "stopka"]],
  [/красная точка|ж[её]лтая/i, ["protektor-leto", "stanok"]], [/ламел|липучк/i, ["zimnyaya", "protektor-sneg", "sledy-sneg"]], [/suv|кроссовер/i, ["jeep-sneg", "protektor-sneg", "protektor-ship"]],
  [/начинающ/i, ["rul", "fary-sneg", "gorod-sneg"]], [/как ездить зимой|трасс|мороз/i, ROAD], [/петербург|гололёд/i, ["spb-kanal", "spb-isaakiy", "spb-sneg", ...CITY]], [/тих|шум/i, ["rul", "stopka", "dozhd-steklo"]],
  [/зим|шип/i, [...WINTER, ...CITY]], [/диск/i, ["disk-spicy", "diski-polki", "disk-serebro"]],
];

/** Что на снимке — для подписи к картинке на сайте */
export const STOCK_ALT: Record<Stock, string> = {
  "balansirovka": "Мастер ставит колесо на балансировочный станок",
  "bokovina": "Колесо легковой машины крупно, видны протектор и боковина",
  "bolt-nasadka": "Колёсный болт затягивают головкой с гайковёртом",
  "bu-kucha": "Подержанные шины, сложенные друг на друга",
  "bu-stopka": "Стопка изношенных шин",
  "cepi": "Колесо с цепью противоскольжения на снегу",
  "disk-hrom": "Литой диск с тонкими спицами крупно",
  "disk-serebro": "Серебристый литой диск с пятью отверстиями под болты",
  "disk-spicy": "Легкосплавный диск со спицами",
  "diski-polki": "Легкосплавные диски на полках мастерской",
  "doroga-zima": "Зимняя дорога в заснеженном лесу",
  "dozhd-avto": "Машина едет по мокрой дороге после дождя",
  "dozhd-noch": "Машины на мокрой улице ночью",
  "dozhd-steklo": "Огни города через мокрое лобовое стекло",
  "drift": "Машина скользит по снегу",
  "elektro": "Водитель держит зарядный кабель электромобиля",
  "fary-sneg": "Машина с включёнными фарами в снегопад",
  "gaykovert": "Мастер отворачивает колесо гайковёртом",
  "glubinomer": "Глубину протектора проверяют измерителем",
  "gorod-fonar": "Снегопад в городе ночью",
  "gorod-noch": "Заснеженная набережная и машины вечером",
  "gorod-sneg": "Снежная каша на городской улице",
  "jeep-sneg": "Колесо внедорожника на снегу",
  "klyuch": "Колёсный болт отворачивают баллонным ключом",
  "klyuch-2": "Мастер в перчатках затягивает колёсный болт ключом",
  "koleso-perchatki": "Мастер в перчатках держит колесо",
  "kucha": "Старые шины в куче",
  "led": "Обледенелая загородная дорога",
  "les-fary": "Машина с включёнными фарами на зимней дороге",
  "luzha": "Старое колесо у лужи",
  "masterskaya": "Шины и оборудование в мастерской",
  "montazh-ruki": "Мастер надевает шину на диск",
  "moyka": "Колесо моют щёткой с пеной",
  "moyka-2": "Колесо в пене на мойке",
  "parkovka-sneg": "Машины под снегом на стоянке",
  "protektor-leto": "Протектор летней шины крупно",
  "protektor-makro": "Канавки протектора крупным планом",
  "protektor-ship": "Протектор с глубокими блоками крупно",
  "protektor-sneg": "Протектор колеса, забитый снегом",
  "razmer": "Размер 205/55 R16 на боковине шины",
  "rul": "Руки водителя на руле",
  "shchetka": "Шину чистят кистью",
  "sledy-koleso": "Колесо машины на снегу",
  "sledy-sneg": "Следы шин на заснеженной дороге",
  "spb-isaakiy": "Зимняя Нева и Исаакиевский собор",
  "spb-kanal": "Зимний Петербург, канал Грибоедова",
  "spb-sneg": "Снегопад в Петербурге",
  "spustilo": "Спущенное колесо внедорожника с баллонным ключом",
  "spustilo-2": "Спущенная шина легковой машины",
  "stanok": "Шину снимают с диска на шиномонтажном станке",
  "staraya": "Старая шина на стальном диске",
  "stopka": "Стопка шин, протектор крупно",
  "stopka-disk": "Комплект шин и колесо на литом диске",
  "trassa-zima": "Машина на зимней загородной дороге",
  "vesna": "Талая вода на дороге весной",
  "yama": "Лужа и разбитый асфальт",
  "zamena-kolesa": "Водитель меняет колесо на обочине",
  "zimnyaya": "Зимняя шина на стальном диске крупно",
};

const seed = (s: string) => parseInt(createHash("md5").update(s).digest("hex").slice(0, 6), 16);
/** Два разных кадра к теме: первый — на обложку, второй — в чистом виде. used — что было недавно, от старых к новым: если показаны все, берём самый давний */
export function stockFor(a: Pick<Article, "slug" | "h1">, used: ReadonlySet<string> = new Set()): [Stock, Stock] {
  const pool = [...new Set(RULES.find(([re]) => re.test(a.h1))?.[1] ?? TYRES)], n = seed(a.slug) % pool.length;
  const turn = [...pool.slice(n), ...pool.slice(0, n)], fresh = turn.filter((p) => !used.has(p)), old = [...used].filter((p): p is Stock => (turn as string[]).includes(p));
  const [first, second] = [...fresh, ...old];
  return [first, second];
}
