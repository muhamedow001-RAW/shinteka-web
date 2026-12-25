/**
 * «Мозг» бота для мессенджеров (Telegram, позже Макс): текст покупателя → ответ из каталога сайта.
 * Без платного ИИ — правила и тот же разбор запроса, что у поиска на сайте.
 * Чистая функция: данные (точки, цены, доставка) передаёт адаптер мессенджера. Ничего не сохраняет.
 * Говорит только подтверждённое владельцем (decisions.md 01.12): монтаж в день покупки, оплата при получении,
 * точки ежедневно, живая очередь, доставка по СПб и ЛО.
 */
import { applyFilter, brandsInStock, filterPath, filterTitle, rub, sizeLabel, totalQty, pointQty, type Filter } from "./catalog";
import { brandLandingFor, parseBrand, parseSize, renamed, searchText, words } from "@/app/(site)/poisk/parse";
import { setFull, tireKind } from "./prices";
import type { Prices } from "./prices";
import type { Point, Season } from "./types";
import { seasonByDate } from "./season";
import { brandModels } from "./models";
import { fullModel, orderCb } from "./bot-order";

export interface BotData {
  points: (Pick<Point, "name" | "address" | "hours" | "lat" | "lng"> & { id?: string })[];
  prices: Prices;
  zones: { name: string; price: number }[];
  phone: string;
  siteUrl: string;
  now?: Date;
  /** мессенджер умеет кнопки заказа (Telegram) */
  order?: boolean;
  /** false — сайт ещё не открыт: на него не ссылаемся */
  sitePublic?: boolean;
}
/** Кнопка: ссылка или шаг заказа (cb) */
export interface BotButton { text: string; url?: string; cb?: string }
export interface BotReply { text: string; buttons: BotButton[] }

const MAX_OFFERS = 5;
const HELP = "Напишите размер шины — например, 205/55 R16 или «205 55 16 зима». Покажу, что есть в наличии, цены и стоимость монтажа.";

export function botReply(input: string, d: BotData): BotReply {
  const url = (p: string) => d.siteUrl.replace(/\/$/, "") + p;
  const s = words(input);
  const base: BotButton[] = [{ text: "Каталог шин", url: url("/shiny/") }, { text: "Адреса точек", url: url("/tochki/") }];

  if (!s || /^(start|старт|привет|здравств|добрый|начать|меню|помощ|help)/.test(s)) {
    return { text: `Здравствуйте! Это Шинтека — шины и шиномонтаж в Петербурге и Ленобласти.\n\n${HELP}\n\nЕщё могу подсказать адреса точек, цены на монтаж и доставку.`, buttons: base };
  }

  const size = parseSize(input);
  if (size) return sizeReply(s, size, d, url);

  const brand = d.sitePublic === false ? null : brandLandingFor(input);
  if (brand) {
    const name = brandsInStock().find((b) => brand.includes(`/${b.slug}/`))?.name ?? "";
    return { text: `Шины ${name}: все модели и размеры — на странице бренда. Напишите размер, и я покажу, что есть в наличии.`, buttons: [{ text: `Шины ${name}`, url: url(brand) }] };
  }

  if (/адрес|где|точк|куда|карт|как добрат|время|часы|работает|открыт/.test(s)) {
    const list = d.points.map((p) => `• ${p.name} — ${p.address}. ${p.hours}`).join("\n");
    return {
      text: `Наши точки — выдача заказов и шиномонтаж:\n${list}\n\nМашины обслуживаем в порядке живой очереди.`,
      buttons: d.points.slice(0, 3).map((p) => ({ text: `Маршрут: ${p.name}`, url: `https://yandex.ru/maps/?rtext=~${p.lat},${p.lng}` })),
    };
  }

  if (/монтаж|переобу|балансир|перебортов/.test(s)) {
    const r = [15, 16, 17, 18].map((x) => `R${x} — ${rub(setFull(d.prices, "car", x))}`).join(", ");
    return { text: `Шиномонтаж легкового авто, комплект из 4 колёс: ${r}. Для кроссоверов, низкого профиля и RunFlat — по отдельному прайсу. Ставим в день покупки, свои шины — по той же цене.\n\nНапишите размер — посчитаю точно.`, buttons: [{ text: "Цены на шиномонтаж", url: url("/shinomontazh/ceny/") }] };
  }

  if (/достав|привез|курьер/.test(s)) {
    const z = d.zones.map((x) => `• ${x.name} — ${rub(x.price)}`).join("\n");
    return { text: `Доставляем по Петербургу и Ленобласти:\n${z}${d.sitePublic === false ? "" : "\n\nЗону по адресу покажет карта на сайте."}`, buttons: [{ text: "Карта зон доставки", url: url("/dostavka/") }] };
  }

  if (/телефон|позвон|звонок|связ|оператор|менеджер|человек/.test(s)) {
    return { text: `Позвоните нам: ${d.phone}. Точки работают ежедневно.`, buttons: [{ text: "Контакты", url: url("/kontakty/") }] };
  }

  if (/оплат|карт[оа]й|налич/.test(s)) {
    return { text: "Оплата — при получении заказа.", buttons: base };
  }

  // «пирелли айс зеро», «хакапелита 9» — модели с ценой «от» и ссылкой на страницу модели
  const found = searchText(input).filter((t) => totalQty(t) > 0);
  if (found.length) {
    const was = renamed(input);
    const models = [...new Set(found.map((t) => t.brandSlug))].flatMap((b) => brandModels(found, b)).sort((a, b) => a.min - b.min).slice(0, MAX_OFFERS);
    return {
      text: `${was ? `${was.was} в России теперь выпускают под названием ${was.now}.\n` : ""}В наличии:\n${models.map((m) => `• ${m.name} — от ${rub(m.min)}/шт`).join("\n")}\n\nНапишите размер — покажу наличие и цену именно в нём.`,
      buttons: models.slice(0, 3).map((m) => ({ text: m.name, url: url(`/shiny/${m.brandSlug}/${m.slug}/`) })),
    };
  }

  return { text: `Не понял запрос. ${HELP}`, buttons: base };
}

function sizeReply(s: string, size: NonNullable<ReturnType<typeof parseSize>>, d: BotData, url: (p: string) => string): BotReply {
  const f: Filter = { ...size };
  const said: Season | undefined = /всесез/.test(s) ? "allseason" : /зим/.test(s) ? "winter" : /лет/.test(s) ? "summer" : undefined;
  if (/нешип|липуч/.test(s)) f.studded = false;
  else if (/шип/.test(s)) f.studded = true;
  f.season = f.studded !== undefined ? "winter" : said ?? seasonByDate(d.now ?? new Date());
  const brand = renamed(s)?.brand ?? parseBrand(s);
  if (brand) f.brand = brand;

  let list = applyFilter(f).filter((t) => totalQty(t) > 0);
  let note = "";
  if (!list.length && (f.brand || f.studded !== undefined)) {
    const g: Filter = { ...size, season: f.season };
    list = applyFilter(g).filter((t) => totalQty(t) > 0);
    if (list.length) { note = "Точного совпадения нет — вот что есть в этом размере.\n"; Object.assign(f, { brand: undefined, studded: undefined }); }
  }
  const title = filterTitle(f);
  const landing = url(filterPath(f));

  if (!size.width) {
    return { text: `${d.sitePublic === false ? "" : `${title}: смотрите все размеры на сайте. `}Напишите полный размер — например, 205/55 R${size.diameter} — и я покажу наличие и цены.\nШиномонтаж R${size.diameter}, легковой, комплект: ${rub(setFull(d.prices, "car", size.diameter!))}.`, buttons: [{ text: title, url: landing }] };
  }
  if (!list.length) {
    const other = applyFilter({ ...size }).filter((t) => totalQty(t) > 0).length;
    return {
      text: `${title}: сейчас нет в наличии.${other ? ` В этом размере есть шины другого сезона — ${other} шт. моделей.` : ""}\nПозвоните ${d.phone} — подскажем.`,
      buttons: [{ text: `Шины ${sizeLabel(size as Required<Filter>)}`, url: url(filterPath({ ...size })) }],
    };
  }
  const top = [...list].sort((a, b) => a.price - b.price).slice(0, MAX_OFFERS);
  const lines = top.map((t) => {
    const here = pointQty(t);
    const where = here > 0 ? `на точках ${here >= 4 ? "есть комплект" : `${here} шт`}` : "со склада — 1–2 дня";
    return `• ${fullModel(t)} ${t.loadIndex}${t.speedIndex}${t.lightTruck ? ", лёгкогрузовая (C)" : ""}${t.studded ? ", шипы" : ""} — ${rub(t.price)}/шт, комплект ${rub(t.price * 4)}; ${where}`;
  });
  // цена монтажа — по найденным шинам, как в корзине; в размере разные виды — называем легковую
  const kindOf = (t: (typeof top)[number]) => (t.lightTruck ? "c" : tireKind(t));
  const one = top.every((t) => kindOf(t) === kindOf(top[0])) ? top[0] : null;
  const mount = one ? setFull(d.prices, tireKind(one), size.diameter!, one.lightTruck) : setFull(d.prices, "car", size.diameter!);
  const mountName = !one || kindOf(one) === "car" ? "легковой" : one.lightTruck ? "шины C" : "низкий профиль и RunFlat";
  const fromStock = top.some((t) => pointQty(t) === 0) ? "\nСо склада готовим к выдаче 1–2 дня и бесплатно привозим на выбранную точку; когда будет готово — сообщим." : "";
  const more = list.length > top.length ? d.sitePublic === false ? `\nВсего вариантов: ${list.length}. Чтобы сузить, добавьте «шипы», «липучка» или бренд.` : `\nВсего моделей: ${list.length} — остальные на сайте.` : "";
  return {
    text: `${note}${title} в наличии, от дешёвых:\n${lines.join("\n")}${fromStock}${more}\n\nШиномонтаж R${size.diameter}, ${mountName}, комплект: ${rub(mount)} — поставим в день покупки. Оплата при получении.`,
    buttons: d.order ? [...top.map((t) => ({ text: `Заказать ${fullModel(t)}`, cb: orderCb(t.id) })), { text: `Все: ${title}`, url: landing }] : [
      { text: `Все: ${title}`, url: landing },
      ...top.slice(0, 2).map((t) => ({ text: fullModel(t), url: url(`/shina/${t.slug}/`) })),
    ],
  };
}

export const BOT_INPUT_MAX = 200;
/** Обрезка и чистка входящего текста (боты могут прислать что угодно) */
export const cleanInput = (s: unknown) => (typeof s === "string" ? s.slice(0, BOT_INPUT_MAX) : "");
