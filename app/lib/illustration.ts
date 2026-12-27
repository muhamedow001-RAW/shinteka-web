import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import type { Article } from "./content";
import { STOCK_ALT, stockFor } from "./post-photos";
import type { Tire } from "./types";

/**
 * Картинка к материалу — ставится сама, и к старым, и к новым (владелец 25.12):
 * 1) своё видео или фото: public/media/stati/<slug>.mp4 | .jpg | .webp — важнее всего остального;
 * 2) статья о бренде — шина этого бренда из каталога;
 * 3) настоящее фото по теме (lib/post-photos.ts, public/img/stock) — владелец 26.12: рисованное «неинтересно».
 * Схема (public/img/stati, рисует scripts/article-images.mjs) остаётся внутри текста как пояснение: schemeFor.
 */
export const SCHEMES = {
  akva: "Схема: перед колесом собирается водяной клин, шина всплывает, руль и тормоз не слушаются",
  balans: "Схема: балансировочный грузик на диске уравнивает колесо и убирает дрожь руля",
  bolty: "Схема: порядок затяжки колёсных болтов крест-накрест, с первого по пятый",
  data: "Дата выпуска шины: в овале после DOT первые две цифры — неделя, вторые две — год",
  datchik: "Схема: датчик давления внутри колеса соединён с вентилем и передаёт сигнал машине",
  davlenie: "Шинный манометр: давление меряют на холодных шинах, норму смотрят на табличке в проёме двери",
  disk: "Параметры диска на схеме: PCD — окружность болтов, DIA — центральное отверстие, ET — вылет",
  etiketka: "Евроэтикетка шины: расход топлива и сцепление на мокром асфальте от A до E, шум снаружи в дБ",
  glubina: "Минимальная глубина протектора: 1,6 мм у летних шин и 4 мм у зимних",
  hranenie: "Как хранить шины: на дисках стопкой или на крюках, без дисков стоя",
  indeksy: "Индексы на шине 91T: нагрузка до 615 кг и скорость до 190 км/ч",
  iznos: "Износ протектора: по краям — низкое давление, по центру — высокое, с одной стороны — углы установки колёс",
  lameli: "Протектор крупно: ламели — тонкие прорези в блоках, канавки отводят воду и снежную кашу",
  montazh: "Шиномонтаж по шагам: снять колесо, сменить шину, отбалансировать, затянуть",
  perestanovka: "Перестановка колёс: направленные шины меняют вперёд-назад, обычные можно крест-накрест",
  profil: "Шина в разрезе: профиль — высота боковины в процентах от ширины",
  prokol: "Где чинят шину: прокол в протекторе обычно ремонтируют, при порезе или грыже на боковине шину меняют",
  razmer: "Размер на боковине 205/55 R16: ширина в миллиметрах, профиль в процентах, диаметр диска в дюймах",
  risunok: "Направленный рисунок ставят по стрелке ROTATION, асимметричный — стороной OUTSIDE наружу",
  runflat: "Без воздуха боковина обычной шины сминается, а усиленная боковина RunFlat держит машину",
  sezon: "Когда менять шины: граница — среднесуточная температура +5…+7 °C",
  shipy: "Два протектора: с шипами — для льда и укатанного снега, липучка с ламелями — для города",
  "shipy-bez": "Шипованный протектор крупно: шипы стоят в блоках рядами со смещением",
  tochki: "Метки на новой шине: жёлтая точка — самое лёгкое место, её ставят к вентилю; красная — неоднородность шины",
  tormoz: "Скорость вдвое больше — тормозной путь вчетверо длиннее",
  zapaska: "Обычное колесо и узкая докатка: на докатке действует ограничение скорости, точный предел на её боковине",
  znaki: "Знаки на шине: M+S — слово производителя, снежинка в горах — шина проверена на снегу",
} as const;
export type Scheme = keyof typeof SCHEMES;

/** По порядку, от частного к общему: первое совпадение выигрывает. Проверяются заголовок и адрес */
const RULES: [RegExp, Scheme][] = [
  [/аквапланир/i, "akva"], [/runflat|ранфлет/i, "runflat"], [/датчик\S* давлен|tpms|ниппел|вентил/i, "datchik"], [/докатк|запаск/i, "zapaska"],
  [/красная точка|ж[её]лтая точка/i, "tochki"], [/евроэтикетк|тих[иа]|шум|китайск|деш[её]в/i, "etiketka"], [/m\+s|снежинк/i, "znaki"], [/ламел/i, "lameli"], [/балансиров|вибрир|вибрац/i, "balans"],
  [/прикип|ступиц|колёсные болты|затяжк|момент|гайк|гаек|после шиномонтажа|поменять колесо|секретк/i, "bolty"], [/храни/i, "hranenie"], [/год выпуска|dot\b/i, "data"],
  [/глубин\S* протектор|когда менять шины|пора менять|срок службы|бу шин/i, "glubina"], [/неравномерн|развал/i, "iznos"], [/перестанов/i, "perestanovka"],
  [/направленн|асимметричн/i, "risunok"], [/маркировка шин/i, "razmer"], [/индекс|\bxl\b/i, "indeksy"], [/азот|давлен|подкачать|сколько качать|в мороз/i, "davlenie"],
  [/прокол|пробило|спускает|спущенн|грыж|порез|герметик|трещин/i, "prokol"], [/тормоз|на льду|занос/i, "tormoz"],
  [/профиль|низкопрофил|широк\S* или узк/i, "profil"], [/et, pcd|центровоч|подбор диск|подобрать диск|ширин\S* диска|вылет|литые или штамп|погнут|покраск\S* диск|кован|проставк|разболтовк/i, "disk"],
  [/размер|маркировк|какие шины выбрать/i, "razmer"], [/шипы или липучк|шипы только|гололёд|зимние шины для петербург/i, "shipy"], [/каш[аеу]/i, "lameli"], [/шип/i, "shipy-bez"], [/на летней|на летние|на зимнюю|переобува|на липучке летом|летнюю резину|зимнюю резину от летней/i, "sezon"], [/липучк/i, "lameli"],
  [/шиномонтаж|перебортов|переобуть|монтаж своих/i, "montazh"],
];
/** Статья об одном бренде: показываем его шину, а не схему */
const BRANDS: [RegExp, string][] = [[/ikon|нокиан|nokian/i, "ikon"], [/gislaved|гиславед/i, "gislaved"], [/pirelli|пирелли/i, "pirelli"], [/cordiant|кордиант/i, "cordiant"], [/viatti/i, "viatti"], [/tunga/i, "tunga"]];

export const schemeFor = (a: Pick<Article, "slug" | "h1">): Scheme | null => (BRANDS.some(([re]) => re.test(a.h1)) ? null : RULES.find(([re]) => re.test(a.h1))?.[1] ?? null);

export type Illustration =
  | { kind: "video"; src: string; alt: string }
  | { kind: "own" | "stock"; src: string; alt: string }
  | { kind: "photo"; src: string; alt: string };

const own = (slug: string, ext: string) => (/^[a-z0-9-]+$/.test(slug) && existsSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "media", "stati", `${slug}.${ext}`)) ? `/media/stati/${slug}.${ext}` : null);

export function illustration(a: Pick<Article, "slug" | "h1">, tires: Tire[], used?: ReadonlySet<string>): Illustration {
  const video = own(a.slug, "mp4");
  if (video) return { kind: "video", src: video, alt: a.h1 };
  const photo = own(a.slug, "webp") ?? own(a.slug, "jpg");
  if (photo) return { kind: "own", src: photo, alt: a.h1 };
  const brand = BRANDS.find(([re]) => re.test(a.h1))?.[1];
  // один снимок у многих размеров: метка снимка — в конце имени файла
  const shots = new Map<string, Tire>();
  if (brand) for (const t of tires.filter((x) => x.image && !x.lightTruck && x.brandSlug === brand).sort((x, y) => (x.id < y.id ? -1 : 1))) shots.set(t.image!.split("-").at(-1)!, t);
  const list = [...shots.values()];
  if (list.length) {
    const t = list[parseInt(createHash("md5").update(a.slug).digest("hex").slice(0, 8), 16) % list.length];
    // в каталоге адрес с доменом сайта; картинке нужен путь — иначе до запуска она не открывается
    return { kind: "photo", src: t.image!.replace(/^https?:\/\/[^/]+(?=\/foto\/)/, ""), alt: `Шина ${t.brand} ${t.model}` };
  }
  const [name] = stockFor(a, used);
  return { kind: "stock", src: `/img/stock/${name}.jpg`, alt: STOCK_ALT[name] };
}

/** Картинки для списка: соседние карточки не повторяют снимок */
export function illustrations<A extends Pick<Article, "slug" | "h1">>(list: A[], tires: Tire[]): (A & { pic: Illustration })[] {
  const last: string[] = [];
  return list.map((a) => {
    const pic = illustration(a, tires, new Set([...new Set([...last].reverse())].reverse())); // порядок — по последнему показу
    if (pic.kind === "stock") last.push(pic.src.slice("/img/stock/".length, -".jpg".length));
    if (last.length > 8) last.shift();
    return { ...a, pic };
  });
}

/** Картинка для превью в соцсетях и ленты Дзена: JPEG понимают все */
export const shareImage = (i: Illustration | null): string | null => (!i || i.kind === "video" ? null : i.src);
