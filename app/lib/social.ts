import { promises as fs } from "node:fs";
import path from "node:path";
import { articlePath, type Article, type Block } from "./content";
import { filterPath, popularSizes, rub, sizeLabel, totalQty } from "./catalog";
import type { Zone } from "./delivery";
import { lineName } from "./models";
import { setFull, type Prices } from "./prices";
import { tsCatalog } from "./catalog-source";
import type { Season, Tire } from "./types";
import { AVG_TIRE, PICKUP_TIERS, SELL_TIERS, perSet, rub as rubB2b } from "./b2b";
import { MAX_API } from "./bot-max";
import { illustration, shareImage } from "./illustration";
import { articleArts, renderArt, tirePhoto, type Art } from "./post-image";
import { stockFor, type Stock } from "./post-photos";
import { SITE, sitePublic } from "./site";

/**
 * Свои каналы: новая статья сайта → пост в Telegram-канале и канале Макс (по одному в день) и лента для Дзена (/feed/dzen.xml).
 * Это не «сетка ссылок»: каналы ведутся от имени Шинтеки и нужны читателям. Сателлиты и копии статей на чужих блогах не делаем —
 * Яндекс и Google за это понижают сайт (docs/research/backlinks-plan.md).
 * Включить: SOCIAL=1 + TELEGRAM_CHANNEL (@имя, бот — администратор канала), MAX_CHANNEL_ID, VK_GROUP_ID + VK_TOKEN (ключ сообщества
 * с правами «стена» и «файлы»; в группе включён раздел «Файлы»; картинка — см. vkPicture). Ключи вписывает владелец: scripts/set-channels.ps1.
 * Сайта в интернете ещё нет — посты без ссылок; после запуска добавить SOCIAL_LINKS=1.
 * Закон о рекламе (скилл post-publishing). Реклама в Telegram с 01.01.2027 запрещена (38-ФЗ, ст. 5 ч. 10.7). Рекламой не считается
 * информация продавца на своей странице об ассортименте, условиях покупки и ценах; считается — когда один товар выделяют среди
 * похожих (ФАС, приказ № 821/23). Поэтому посты с ценами — это весь список по размеру или прайс, без оценок и призывов: см. risky().
 */
export type Channel = "telegram" | "max" | "vk";
export const CHANNEL_NAME: Record<Channel, string> = { telegram: "Telegram", max: "Макс", vk: "ВКонтакте" };
export interface Posted { slug: string; channel: Channel; at: string }
/** arts — кадры поста по порядку, первый — обложка. id: у статьи — её slug, «size:205-55-r16» — наличие по размеру, «price:…» — прайс на услугу. path — страница сайта */
export interface Post { id: string; title: string; text: string; path: string; arts?: Art[];
  /** без звука у подписчиков: серия из десятков постов подряд */
  silent?: boolean }
export interface SocialData { articles: Article[]; tires: Tire[]; prices: Prices; zones: Zone[]; points: { name: string; hours: string }[]; phone: string;
  /** подписчиков Telegram-канала; не узнали — нет значения, пост партнёрам ждёт */
  subscribers?: number }

const HOUR_FROM = 10, HOUR_TO = 23; // по Москве: ночью не публикуем; вечер — на случай, если компьютер днём спал
const msk = (d: Date) => new Date(d.getTime() + 3 * 3600e3);

/** Статья не к сезону: зимой не пишем про летние шины, летом — про лёд и шипы */
export function offSeason(a: Pick<Article, "h1">, now: Date): boolean {
  const m = msk(now).getUTCMonth(); // 0 — январь
  const winter = /зим|л[её]д|льд|снег|снеж|мороз|гололед|гололёд|шип/i.test(a.h1), summer = /лет[он]/i.test(a.h1);
  // привязанные к моменту: переобувка на летнюю и «весной» — февраль–май, на зимнюю — сентябрь–ноябрь
  if (/на летн|весн/i.test(a.h1)) return !(m >= 1 && m <= 4);
  if (/переобува\S* на зимн|к зиме/i.test(a.h1)) return !(m >= 8 && m <= 11);
  if (winter && summer) return false;
  return m >= 9 || m <= 1 ? summer : m >= 3 && m <= 7 ? winter : false;
}

/** Слова, которые превращают сведения в рекламу: оценки, срочность, призыв. Проверяются все посты перед отправкой */
export const risky = (text: string): boolean =>
  /лучш(?:ая|ее|ий|ие) (?:цен|шин|резин|выбор|предложен)|сам(?:ая|ое|ый|ые) (?:низк|дешёв|дешев|выгодн|надёжн|надежн|хорош)|№ ?1|номер один|(?<!когда )выгодн|успей|спешите|только сегодня|последние дни|покупайте|купите|закажите|заказывайте|(?<!по)звоните|приходите|приезжайте|не упустите|гарантируем|супер|суперцен|хит продаж|распродаж/i.test(text);
/** Статья об одном бренде выделяет его среди других — в каналы не ставим */
const oneBrand = (a: Article) => /производител|чь[её] |чей |ikon|pirelli|пирелли|gislaved|viatti|cordiant|кордиант|нокиан|tunga|китайск/i.test(a.h1);

const plus = (at: Date, days: number) => new Date(at.getTime() + days * 864e5);
/** Прошло ли достаточно дней с прошлого такого поста: цены и наличие меняются, повтор полезен */
const rested = (id: string, mine: Posted[], days: number, now: Date) => !mine.some((p) => p.slug === id && plus(new Date(p.at), days) > now);

const dateRu = (d: Date) => d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" }).replace(/ г\.$/, "");
const where = (d: SocialData) => `Точки: ${d.points.map((p) => p.name).join(", ")}. ${d.points[0]?.hours ?? ""}, живая очередь.`;

/** Сезон, который сейчас продаём: сентябрь–февраль зима, март–август лето (как на главной) */
const seasonNow = (now: Date): Season => { const m = msk(now).getUTCMonth(); return m >= 8 || m <= 1 ? "winter" : "summer"; };

/**
 * Наличие по размеру: ВСЕ модели списком, одинаковыми строками, от дешёвых. Никого не выделяем — это сведения об ассортименте.
 * Меньше четырёх моделей или один бренд — не публикуем: такой пост уже похож на продвижение конкретного товара.
 */
export function sizePost(d: SocialData, size: { slug: string; width: number; profile: number; diameter: number }, now: Date): Post | null {
  const season = seasonNow(now);
  const fit = d.tires.filter((t) => t.season === season && t.width === size.width && t.profile === size.profile && t.diameter === size.diameter && !t.lightTruck && totalQty(t) >= 4);
  const best = new Map<string, Tire>();
  for (const t of [...fit].sort((a, b) => a.price - b.price)) { const k = `${t.brand} ${lineName(t.brand, t.model)}${t.runflat ? " RunFlat" : ""}`; if (!best.has(k)) best.set(k, t); }
  if (best.size < 4 || best.size > 16 || new Set([...best.values()].map((t) => t.brandSlug)).size < 2) return null;
  const rows = (f: (t: Tire) => boolean) => [...best].filter(([, t]) => f(t)).map(([name, t]) => `• ${name}: ${rub(t.price)}, комплект ${rub(t.price * 4)}`);
  const studs = rows((t) => t.studded), no = rows((t) => !t.studded);
  const name = `${season === "winter" ? "Зимние" : "Летние"} шины ${sizeLabel(size)}`;
  const lists = season === "winter" ? [studs.length ? `С шипами\n${studs.join("\n")}` : "", no.length ? `Без шипов\n${no.join("\n")}` : ""] : [[...studs, ...no].join("\n")];
  const text = [
    `${name}: что есть и сколько стоит`,
    ...lists,
    `Цены за шину и за четыре на ${dateRu(now)}. Наличие меняется каждую неделю.`,
    `Шиномонтаж четырёх колёс R${size.diameter}: ${rub(setFull(d.prices, "car", size.diameter))}, для низкого профиля, RunFlat и больших машин ${rub(setFull(d.prices, "lp", size.diameter))}. Со склада привозим на точку за 1–2 дня, оплата при получении.`,
    `${where(d)} Телефон ${d.phone}`,
  ].filter(Boolean).join("\n\n");
  const [photo] = stockFor({ slug: size.slug, h1: season === "winter" ? "Зимние шины" : "Шины для дождя: протектор, аквапланирование" });
  const cover: Art = { kind: "cover", head: name, sub: `Моделей: ${best.size}, от ${rub(Math.min(...[...best.values()].map((t) => t.price)))} за шину`, stock: photo };
  const art: Art = { kind: "list", head: name, sub: "Цена за одну шину, все модели в наличии", foot: `Цены на ${dateRu(now)}`, stock: photo, rows: [...best].map(([n, t]) => ({ name: n, value: rub(t.price), photo: tirePhoto(t) })) };
  return { id: `size:${size.slug}`, title: name, text, arts: [cover, art], path: filterPath({ season, width: size.width, profile: size.profile, diameter: size.diameter }) };
}

/** Прайс на услуги и доставку — полными списками из админки */
export function pricePosts(d: SocialData, now: Date): Post[] {
  const p = d.prices, [car, lp] = p.mount, foot = `Цены на ${dateRu(now)}.\n\n${where(d)} Телефон ${d.phone}`;
  const x = (n: string) => p.extras.find((e) => e.name === n)?.price;
  const hole = [["жгут, колесо не снимаем", x("Установка жгута без снятия колеса")], ["грибок", x("Установка грибка")], ["заплатка", x("Установка заплатки")]].filter(([, v]) => v).map(([n, v]) => `• ${n}: ${v} ₽`);
  const list = (stock: Stock, head: string, sub: string, rows: { name: string; value: string; note?: string }[]): Art[] => [{ kind: "cover", head, stock }, { kind: "list", head, sub, rows, stock, foot: `Цены на ${dateRu(now)}` }];
  return [
    { id: "price:mount", title: "Сколько стоит шиномонтаж", arts: list("stanok", "Сколько стоит шиномонтаж", "Четыре колеса. Слева легковая, справа внедорожник, RunFlat или низкий профиль", car.cols.map((c, i) => ({ name: c, value: rub(car.total1[i] * 4), note: lp.total1[i] ? rub(lp.total1[i] * 4) : "" }))), path: "/shinomontazh/ceny/", text: `Сколько стоит шиномонтаж: четыре колеса\n\nЛегковая машина / низкий профиль, RunFlat и внедорожник\n${car.cols.map((c, i) => (lp.total1[i] ? `• ${c}: ${rub(car.total1[i] * 4)} / ${rub(lp.total1[i] * 4)}` : `• ${c}: ${rub(car.total1[i] * 4)}`)).join("\n")}\n\nСюда входит снятие и установка колеса, замена шины, балансировка и мойка. Со своими шинами цена та же.\n\n${foot}` },
    { id: "price:rims", title: "Сколько стоит выправить диск", arts: list("diski-polki", "Сколько стоит выправить диск", "Литые по размеру, стальные любого размера", [...p.rimsCast.cols.map((c, i) => ({ name: `Литой ${c}`, value: `от ${rub(p.rimsCast.from[i])}` })), { name: "Стальной", value: `от ${rub(p.rimsSteelFrom)}` }]), path: "/shinomontazh/remont-diskov/", text: `Сколько стоит выправить диск\n\nЛитой\n${p.rimsCast.cols.map((c, i) => `• ${c}: от ${rub(p.rimsCast.from[i])}`).join("\n")}\n\nСтальной, любой размер: от ${rub(p.rimsSteelFrom)}\n\nТочную сумму мастер называет после осмотра. Диск с трещиной надёжнее заменить.\n\n${foot}` },
    ...(hole.length ? [{ id: "price:puncture", title: "Сколько стоит ремонт прокола", arts: list("spustilo-2", "Сколько стоит ремонт прокола", "Прокол в протекторе, цена за один", [["Жгут, колесо не снимаем", x("Установка жгута без снятия колеса")], ["Грибок", x("Установка грибка")], ["Заплатка", x("Установка заплатки")]].filter(([, v]) => v).map(([n, v]) => ({ name: `${n}`, value: `${v} ₽` }))), path: "/shinomontazh/remont-shin/", text: `Сколько стоит ремонт прокола\n\n${hole.join("\n")}\n\nРемонтируют проколы в протекторе. Порез или прокол на боковине обычно не чинят: повреждены нити, которые держат шину.\n\n${foot}` }] : []),
    { id: "price:delivery", title: "Доставка шин: зоны и цены", arts: list("stopka-disk", "Доставка шин по Петербургу", "И ближайшим районам области. На точке забрать бесплатно", d.zones.map((z) => ({ name: z.name, value: rub(z.price) }))), path: "/dostavka/", text: `Доставка шин по Петербургу и ближайшим районам области\n\n${d.zones.map((z) => `• ${z.name}: ${rub(z.price)}`).join("\n")}\n\nЗабрать на точке можно бесплатно. Оплата при получении.\n\n${foot}` },
  ];
}

/** Сколько подписчиков нужно, чтобы рассказать о работе с партнёрами (владелец 25.12) */
export const PARTNERS_AT = 500;
/**
 * Пост «Партнёрам»: выходит один раз, когда в канале набралось PARTNERS_AT подписчиков, вместо обычного поста дня.
 * Ждёт BOT_PARTNERS=1 — признака, что бот продаж уже принимает заявку партнёра (docs/bot-scenario.md): звать в форму, которой нет, нельзя.
 */
export function partnersPost(): Post {
  const span = (t: readonly { pct: number }[]) => `${rubB2b(perSet(t[0].pct)).replace(/\s₽/, "")}–${rubB2b(perSet(t[t.length - 1].pct))}`;
  const text = `Шиномонтажам, мастерам и продавцам шин: как с нами работают

Три формата, их можно совмещать:
• Продаёте шины без своего склада. Цена для вас ниже розничной: с комплекта это ${span(SELL_TIERS)}, зависит от объёма за месяц
• Пункт выдачи. Принимаете и выдаёте наши заказы: ${span(PICKUP_TIERS)} с комплекта
• Передаёте клиентов, когда у вас нет нужных шин. Условия обсуждаем отдельно

Суммы посчитаны от средней цены шины ${rubB2b(AVG_TIRE)}.

Как это устроено: заказ оформляете в своём кабинете, до нашей точки привозим за 1–2 дня. Начать можно с одного комплекта, ИП или ООО не обязательно.

Заявка в боте: какой формат интересен, где ваша точка и как с вами связаться. Дальше перезванивает менеджер.`;
  return { id: "partners", title: "Партнёрам: шиномонтажам и продавцам шин", text, path: "/partneram/", arts: [{ kind: "cover", stock: "masterskaya", head: "Шиномонтажам и продавцам шин", sub: `До ${rubB2b(perSet(SELL_TIERS[SELL_TIERS.length - 1].pct))} с комплекта` }] };
}

/** Очередь статей: самая новая, самая старая, снова новая — и свежее не ждёт, и ранние доходят до читателя */
/** all — и не к сезону, и об одном бренде: владелец просит выложить всё, что есть (26.12) */
function articlePosts(d: SocialData, mine: Posted[], now: Date, used?: ReadonlySet<string>, all = false): Post[] {
  const done = new Set(mine.map((p) => p.slug));
  const at = (a: Article) => a.publishedAt ?? a.createdAt;
  return d.articles
    .filter((a) => a.status === "published" && !done.has(a.slug) && (all || (!offSeason(a, now) && !oneBrand(a))))
    .sort((a, b) => at(b).localeCompare(at(a)))
    .map((a) => ({ id: a.slug, title: a.h1, text: postText(a), path: articlePath(a), arts: articleArts(a, used) }))
    .filter((p) => !risky(p.text));
}

/**
 * Что дальше в канале. Через один: полезный материал и конкретика с ценами (наличие по размеру — по спросу; каждый восьмой пост — прайс).
 * Нечего ставить из одного вида — берём из другого.
 */
export function nextPost(d: SocialData, posted: Posted[], channel: Channel, now: Date): Post | null {
  const mine = posted.filter((p) => p.channel === channel), k = mine.filter((p) => p.slug !== "partners").length;
  if (channel === "telegram" && process.env.BOT_PARTNERS === "1" && (d.subscribers ?? 0) >= PARTNERS_AT && !mine.some((p) => p.slug === "partners")) return partnersPost();
  const articles = articlePosts(d, mine, now), used = mine.filter((p) => !/^(size|price):|^partners$/.test(p.slug)).length;
  const article = () => (used % 2 === 0 ? articles[0] : articles.at(-1)) ?? null;
  const ok = (p: Post | null): p is Post => !!p && !risky(p.text);
  const size = () => { for (const s of popularSizes(seasonNow(now))) if (rested(`size:${s.slug}`, mine, 45, now)) { const p = sizePost(d, s, now); if (ok(p)) return p; } return null; };
  const price = () => pricePosts(d, now).filter((p) => rested(p.id, mine, 90, now)).find(ok) ?? null;
  if (k % 2 === 0) return article() ?? size() ?? price();
  return (k % 8 === 7 ? price() ?? size() : size() ?? price()) ?? article();
}

/** Ближайшие посты для админки: представляем, что каждый день выходит по одному */
export function socialQueue(d: SocialData, posted: Posted[], channel: Channel, now: Date, limit: number): Post[] {
  const out: Post[] = [], past = [...posted];
  for (let day = 0; out.length < limit; day++) {
    const when = plus(now, day), p = nextPost(d, past, channel, when);
    if (!p) break;
    out.push(p);
    past.push({ slug: p.id, channel, at: when.toISOString() });
  }
  return out;
}

/** Можно ли публиковать сейчас: днём и не больше одного поста в день */
export function postTime(posted: Posted[], channel: Channel, now: Date): boolean {
  const t = msk(now), day = t.toISOString().slice(0, 10), hour = t.getUTCHours();
  return hour >= HOUR_FROM && hour < HOUR_TO && !posted.some((p) => p.channel === channel && msk(new Date(p.at)).toISOString().slice(0, 10) === day);
}

const cut = (s: string, n: number) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n)).replace(/[,;:—–-]\s*$/, "") + "…");

/** Подпись к картинке в Telegram — не длиннее 1024 знаков */
const CAPTION = 1024;

/**
 * Текст поста: вопрос, суть и список из первого раздела статьи со своим подзаголовком. Список берём целиком (шаги нельзя
 * обрывать на середине) и только из первого раздела: дальше речь уже о частностях, без контекста они вводят в заблуждение.
 */
export function postText(a: Article): string {
  const heads = a.blocks.flatMap((b, i) => (b.type === "h2" ? [i] : []));
  const first = a.blocks.slice(0, heads[1] ?? a.blocks.length);
  const list = first.find((b): b is Extract<Block, { type: "ul" | "ol" }> => b.type === "ul" || b.type === "ol");
  const head = first.find((b): b is Extract<Block, { type: "h2" }> => b.type === "h2")?.text;
  const points = (list?.items ?? []).map((x, i) => (list?.type === "ol" ? `${i + 1}. ${x}` : `• ${x}`)).join("\n");
  const more = points ? [head, points].filter(Boolean).join("\n") : "", room = CAPTION - a.h1.length - more.length - 4;
  // список не помещается в подпись к картинке целиком — сокращаем ответ, а если и так тесно, оставляем только ответ
  const answer = a.answer || a.description, keep = !!more && (answer.length <= room || room >= 160);
  return [a.h1, cut(answer, keep ? Math.min(500, room - 1) : 500), keep ? more : ""].filter(Boolean).join("\n\n");
}

/** Метка источника — чтобы в Метрике было видно, какой канал приводит людей */
export const postUrl = (p: Post, channel: Channel) => `${SITE.url}${p.path}?utm_source=${channel}&utm_medium=social`;

/** Ссылки на сайт — только когда он открыт в интернете: до запуска домен не наш или не отвечает */
export const socialLinks = sitePublic;
/** В канал пишет бот уведомлений (@shinteka_bot — администратор канала), покупателям отвечает отдельный бот продаж */
const channelToken = () => process.env.TELEGRAM_BOT_TOKEN ?? "";
/**
 * Кнопка под постом Telegram — в бота продаж: TELEGRAM_SHOP_BOT_NAME (ведётся в панели Tires Sync) или бот сайта (TELEGRAM_SHOP_BOT_TOKEN).
 * В ссылке — откуда пришли: size-205-55-r16, partner или kanal. Бот панели незнакомую метку пропускает и просто здоровается.
 */
export function shopBotButton(p: Post): { text: string; url: string } | null {
  const panel = process.env.TELEGRAM_SHOP_BOT_NAME;
  const user = panel || (process.env.TELEGRAM_SHOP_BOT_TOKEN && process.env.TELEGRAM_BOT_USERNAME);
  if (!user) return null;
  if (p.id === "partners") return { text: "Заявка партнёра", url: `https://t.me/${user}?start=partner` };
  const size = /^size:(\d{3}-\d{2}-r\d{2})$/.exec(p.id)?.[1];
  return { text: size ? "Этот размер в боте" : "Подбор шин в боте", url: `https://t.me/${user}?start=${size ? `size-${size}` : "kanal"}` };
}

export function postBody(channel: Channel, a: Post): object {
  const links = socialLinks();
  const button = { text: "Подробнее на сайте", url: postUrl(a, channel) };
  const bot = shopBotButton(a), rows = [...(links ? [[button]] : []), ...(bot ? [[bot]] : [])];
  if (channel === "vk") return { owner_id: `-${process.env.VK_GROUP_ID}`, from_group: "1", message: a.text, v: "5.199", ...(links ? { attachments: postUrl(a, channel) } : {}) };
  return channel === "telegram"
    ? { chat_id: process.env.TELEGRAM_CHANNEL, text: a.text, ...(a.silent ? { disable_notification: true } : {}), link_preview_options: links ? { url: `${SITE.url}${a.path}` } : { is_disabled: true }, ...(rows.length ? { reply_markup: { inline_keyboard: rows } } : {}) }
    : { text: a.text, ...(links ? { attachments: [{ type: "inline_keyboard", payload: { buttons: [[{ type: "link", ...button }]] } }] } : {}) };
}

/** Кадры поста в JPEG; не нарисовался один — остаются остальные */
async function shots(a: Post): Promise<Buffer[]> {
  const { default: sharp } = await import("sharp"), out: Buffer[] = [];
  for (const art of a.arts ?? []) {
    const jpg = await renderArt(art).then((png) => sharp(png).jpeg({ quality: 90 }).toBuffer()).catch((e) => { console.warn("social: картинка не нарисовалась:", e instanceof Error ? e.message : e); return null; });
    if (jpg) out.push(jpg);
  }
  return out;
}

/**
 * Та же запись с медиа: один кадр — фото с подписью и кнопкой, несколько — альбом (кнопок у альбомов Telegram нет, бот — строкой в подписи).
 * null — кадров нет или Telegram их не принял: отправляем текстом.
 */
async function sendPhoto(a: Post): Promise<boolean | null> {
  const pics = await shots(a);
  if (!pics.length) return null;
  const { chat_id, text, reply_markup } = postBody("telegram", a) as { chat_id: string; text: string; reply_markup?: object };
  const form = new FormData(), file = (b: Buffer) => new Blob([new Uint8Array(b)], { type: "image/jpeg" });
  form.set("chat_id", chat_id);
  if (a.silent) form.set("disable_notification", "true");
  if (pics.length === 1) {
    form.set("caption", text);
    if (reply_markup) form.set("reply_markup", JSON.stringify(reply_markup));
    form.set("photo", file(pics[0]), "post.jpg");
  } else {
    const bot = shopBotButton(a), tail = bot ? `\n\n${bot.text}: ${bot.url}` : "";
    form.set("media", JSON.stringify(pics.map((_, i) => ({ type: "photo", media: `attach://p${i}`, ...(i ? {} : { caption: text.length + tail.length <= CAPTION ? text + tail : text }) }))));
    pics.forEach((b, i) => form.set(`p${i}`, file(b), `p${i}.jpg`));
  }
  // обрыв связи — ошибка, а не «отправить текстом»: пост мог дойти, и вышли бы два
  const res = await fetch(`https://api.telegram.org/bot${channelToken()}/${pics.length === 1 ? "sendPhoto" : "sendMediaGroup"}`, { method: "POST", body: form, signal: AbortSignal.timeout(90_000) });
  if (res.ok) return true;
  console.warn(`social: Telegram не принял картинку (${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)})`);
  return res.status === 400 || res.status === 413 ? null : false;
}

/**
 * Кадры для ВКонтакте — одним файлом GIF: они сменяют друг друга в ленте. Фото ключу сообщества недоступны (dev.vk.ru): загрузка на
 * стену — ошибка 27, а фото, загруженное как для сообщения, ВК молча убирает из записи (проверено 26.12.2026). Файлы разрешены,
 * если в группе включён раздел «Файлы» (Управление → Разделы), иначе ошибка 15. Не вышло — пост ждёт: без медиа не публикуем.
 */
const RETRY_MS = process.env.NODE_ENV === "test" ? 1 : 2000;
async function vkPicture(a: Post): Promise<string | null> {
  const api = async <T>(method: string, params: Record<string, string>): Promise<T> => {
    const r = await fetch(`https://api.vk.com/method/${method}`, { method: "POST", headers: { Authorization: `Bearer ${process.env.VK_TOKEN}` }, body: new URLSearchParams({ ...params, v: "5.199" }), signal: AbortSignal.timeout(15_000) });
    const j = (await r.json()) as { response?: T; error?: { error_code?: number; error_msg?: string } };
    if (!j.response) throw new Error(`${method}: ${j.error?.error_code} ${j.error?.error_msg}`);
    return j.response;
  };
  try {
    const server = async () => {
      const url = String((await api<{ upload_url: string }>("docs.getWallUploadServer", { group_id: String(process.env.VK_GROUP_ID) })).upload_url);
      if (!/^https:\/\/([\w-]+\.)+(vk\.com|vk\.ru|vkuserdocs\.ru|userapi\.com)\//.test(url)) throw new Error("незнакомый адрес загрузки");
      return url;
    };
    // адрес — первым: раздел «Файлы» выключен — рисовать незачем
    let url = await server();
    const pics = await shots(a);
    if (!pics.length) return null;
    const gif = new Blob([new Uint8Array(await slides(pics))], { type: "image/gif" });
    // сервер загрузки случайно теряет файл (no_file_no_tmp_dir) и принимает тот же со второго-третьего раза (26.12.2026)
    let up: { file?: string; error?: string } = {};
    for (let n = 1; !up.file; n++) {
      const form = new FormData();
      form.set("file", gif, "shinteka.gif");
      up = (await fetch(url, { method: "POST", body: form, signal: AbortSignal.timeout(60_000) }).then((r) => r.json()).catch((e) => ({ error: e instanceof Error ? e.message : "нет ответа" }))) as typeof up;
      if (up.file) break;
      if (n >= 6) throw new Error(`загрузка: ${up.error ?? "нет файла в ответе"}`);
      await new Promise((ok) => setTimeout(ok, RETRY_MS * n));
      url = await server();
    }
    const { doc } = await api<{ doc?: { id?: number; owner_id?: number } }>("docs.save", { file: up.file!, title: a.title.slice(0, 120) });
    return doc?.id && doc.owner_id ? `doc${doc.owner_id}_${doc.id}` : null;
  } catch (e) {
    console.warn("social: картинка для ВКонтакте не загрузилась:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Кадры в GIF: каждый стоит 3,5 с, между ними короткое растворение */
async function slides(pics: Buffer[]): Promise<Buffer> {
  const { default: sharp } = await import("sharp"), W = 720, H = 900, frames: Buffer[] = [], delay: number[] = [];
  const small = await Promise.all(pics.map((p) => sharp(p).resize(W, H).png().toBuffer()));
  for (let i = 0; i < small.length; i++) {
    frames.push(small[i]); delay.push(3500);
    if (small.length < 2) break;
    const next = await sharp(small[(i + 1) % small.length]).ensureAlpha().raw().toBuffer();
    for (const k of [0.25, 0.5, 0.75]) {
      const veil = Buffer.from(next);
      for (let x = 3; x < veil.length; x += 4) veil[x] = Math.round(255 * k);
      frames.push(await sharp(small[i]).composite([{ input: veil, raw: { width: W, height: H, channels: 4 } }]).png().toBuffer()); delay.push(80);
    }
  }
  return frames.length < 2 ? sharp(frames[0]).gif({ dither: 0.8 }).toBuffer() : sharp(frames, { join: { animated: true } }).gif({ delay, loop: 0, dither: 0.8 }).toBuffer();
}

async function send(channel: Channel, a: Post): Promise<boolean> {
  if (channel === "vk") {
    const picture = await vkPicture(a);
    if (!picture && a.arts?.length) return false;
    // ключ — в заголовке, а не в адресе: адреса попадают в журналы. ВК отвечает 200 и на ошибку, смотрим тело
    const r = await fetch("https://api.vk.com/method/wall.post", { method: "POST", headers: { Authorization: `Bearer ${process.env.VK_TOKEN}` }, body: new URLSearchParams({ ...(postBody("vk", a) as Record<string, string>), ...(picture ? { attachments: picture } : {}) }), signal: AbortSignal.timeout(10_000) });
    const j = (await r.json().catch(() => null)) as { response?: { post_id?: number }; error?: { error_code?: number; error_msg?: string } } | null;
    if (j?.error) console.warn(`social: ВКонтакте отказал (${j.error.error_code}: ${j.error.error_msg})`);
    return !!j?.response?.post_id;
  }
  const tg = channel === "telegram";
  if (tg && a.arts?.length && a.text.length <= CAPTION) {
    const done = await sendPhoto(a);
    if (done !== null) return done;
  }
  const res = await fetch(
    tg ? `https://api.telegram.org/bot${channelToken()}/sendMessage` : `${MAX_API}/messages?chat_id=${encodeURIComponent(process.env.MAX_CHANNEL_ID ?? "")}`,
    {
      method: "POST",
      headers: { "content-type": "application/json", ...(tg ? {} : { Authorization: process.env.MAX_BOT_TOKEN ?? "" }) },
      body: JSON.stringify(postBody(channel, a)),
      signal: AbortSignal.timeout(10_000),
    },
  );
  // причина отказа — в журнал (в ответе её называет площадка, ключа там нет): например, бота нет в канале
  if (!res.ok) console.warn(`social: ${CHANNEL_NAME[channel]} отказал (${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)})`);
  return res.ok;
}

export function socialChannels(): Channel[] {
  if (process.env.SOCIAL !== "1") return [];
  return [...(process.env.TELEGRAM_CHANNEL && channelToken() ? ["telegram" as const] : []), ...(process.env.MAX_CHANNEL_ID && process.env.MAX_BOT_TOKEN ? ["max" as const] : []), ...(/^\d+$/.test(process.env.VK_GROUP_ID ?? "") && process.env.VK_TOKEN ? ["vk" as const] : [])];
}

const file = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data", "social.json");
/** Нет файла — ещё ничего не публиковали; файл повреждён — ошибка: иначе канал получил бы все посты заново */
export async function readPosted(): Promise<Posted[]> {
  try {
    return JSON.parse(await fs.readFile(file(), "utf8")) as Posted[];
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

/** Один проход: в каждый включённый канал — не больше одного поста. Не дошло — попробуем в следующий раз. */
export async function socialTick(data: SocialData, now = new Date(), post = send): Promise<Posted[]> {
  const out: Posted[] = [];
  for (const channel of socialChannels()) {
    const posted = await readPosted();
    const a = postTime(posted, channel, now) ? nextPost(data, posted, channel, now) : null;
    if (!a || !(await post(channel, a).catch(() => false))) continue;
    const row = { slug: a.id, channel, at: now.toISOString() };
    await saveJson(file(), [...posted, row]);
    out.push(row);
  }
  return out;
}

async function saveJson(to: string, data: unknown) {
  await fs.mkdir(path.dirname(to), { recursive: true });
  await fs.writeFile(`${to}.tmp`, JSON.stringify(data, null, 1), "utf8");
  await fs.rename(`${to}.tmp`, to);
}

/**
 * Серия: уже готовые статьи выходят в новой группе пачкой, а не по одной в день (владелец 25.12). Задаётся файлом
 * data/social-series.json, сама заканчивается в until или когда статьи кончились; потом канал живёт по обычному расписанию.
 * Компьютер спал — пропущенное не вываливается разом: выходит один пост и снова случайный промежуток.
 */
/** max — предел постов за windowH часов подряд; all — и не к сезону, и об одном бренде; silent — без звука */
export interface Series { channel: Channel; until: string; max: number; windowH: number; gapMin: [number, number]; nextAt: string; fails?: number; done?: string; all?: boolean; silent?: boolean }
/** У каждого канала своя серия: у ВКонтакте social-series.json, у Telegram social-series-telegram.json */
const SERIES = ["social-series.json", "social-series-telegram.json"] as const;
const seriesPath = (name: string) => path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data", name);
/** Следующая статья серии: та же очередь, но без снимков, которые были в последних шести постах */
export function seriesPost(d: SocialData, posted: Posted[], channel: Channel, now: Date, all = false): Post | null {
  const mine = posted.filter((p) => p.channel === channel), used = usedShots(d, mine.slice(-6));
  const queue = articlePosts(d, mine, now, used, all), from = mine.length % 2 ? [...queue].reverse() : queue;
  return from.find((p) => !shotsOf(p).slice(0, 1).some((x) => used.has(x))) ?? from[0] ?? null;
}
const shotsOf = (p: Post) => (p.arts ?? []).flatMap((x) => (x.stock ? [x.stock] : []));
/** Какие снимки уже были: повторяем выбор по порядку постов, он зависит только от них */
function usedShots(d: SocialData, last: Posted[]): Set<string> {
  const out = new Set<string>();
  for (const p of last) {
    const a = d.articles.find((x) => x.slug === p.slug);
    if (a) for (const s of stockFor(a, new Set(out))) out.add(s);
  }
  return out;
}

export async function seriesTick(data: SocialData, now = new Date(), post = send, random = Math.random, name: (typeof SERIES)[number] = SERIES[0]): Promise<Posted | null> {
  const seriesFile = () => seriesPath(name);
  const s = JSON.parse(await fs.readFile(seriesFile(), "utf8").catch(() => "null")) as Series | null;
  if (!s || s.done || !socialChannels().includes(s.channel)) return null;
  const end = (done: string) => saveJson(seriesFile(), { ...s, done }).then(() => null);
  if (now >= new Date(s.until)) return end("время вышло");
  if (now < new Date(s.nextAt)) return null;
  const nextAt = new Date(now.getTime() + (s.gapMin[0] + random() * (s.gapMin[1] - s.gapMin[0])) * 60_000).toISOString();
  const posted = await readPosted(), from = now.getTime() - s.windowH * 3600e3;
  if (posted.filter((p) => p.channel === s.channel && Date.parse(p.at) > from).length >= s.max) return null;
  const a = seriesPost(data, posted, s.channel, now, s.all);
  if (!a) return end("статьи кончились");
  // промежуток записываем до отправки: оборвётся сайт — не выйдет второй такой же пост сразу
  await saveJson(seriesFile(), { ...s, nextAt });
  if (!(await post(s.channel, s.silent ? { ...a, silent: true } : a).catch(() => false))) {
    const fails = (s.fails ?? 0) + 1;
    // площадка отказывает подряд — пробуем раз в час, а не бросаем серию: владелец может исправить настройку группы
    await saveJson(seriesFile(), { ...s, nextAt: fails >= 5 ? new Date(now.getTime() + 3600e3).toISOString() : nextAt, fails });
    return null;
  }
  const row = { slug: a.id, channel: s.channel, at: now.toISOString() };
  await saveJson(file(), [...posted, row]);
  await saveJson(seriesFile(), { ...s, nextAt, fails: 0 });
  return row;
}

/** Число подписчиков нужно, только пока пост партнёрам не вышел */
async function telegramSubscribers(): Promise<number | undefined> {
  if (process.env.BOT_PARTNERS !== "1" || !socialChannels().includes("telegram")) return undefined;
  const r = await fetch(`https://api.telegram.org/bot${channelToken()}/getChatMemberCount?chat_id=${encodeURIComponent(process.env.TELEGRAM_CHANNEL ?? "")}`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as { result?: number } | null | undefined;
  return typeof j?.result === "number" ? j.result : undefined;
}

let started = false;
/**
 * Всё, из чего собираются посты: статьи, каталог, прайс, доставка, точки. Каталог — только настоящий и свежий: без копии
 * Tires Sync на сайте демо-шины, а когда остатки в самой Tires Sync стоят, цены устаревают. Тогда постов о наличии просто нет.
 */
const FRESH_MS = 48 * 3600e3;
export const freshTires = (list: Tire[] | null, at: string | null | undefined, now = Date.now()): Tire[] => (list && at && now - Date.parse(at) < FRESH_MS ? list : []);
export async function socialData(): Promise<SocialData> {
  const [store, { readStockAt }, { listPublished }, { contacts }] = await Promise.all([import("./store"), import("./sync/freshness"), import("./texts/articles"), import("./contacts")]);
  const [articles, prices, delivery, points, stockAt] = await Promise.all([listPublished(), store.getPrices(), store.getDelivery(), store.getActivePoints(), readStockAt()]);
  return { articles, tires: freshTires(tsCatalog(), stockAt), prices, zones: delivery.zones, points, phone: (await contacts()).phone };
}

export function startSocial(load = socialData) {
  if (started || !socialChannels().length) return;
  started = true;
  // очередь одна: обычный пост и серия пишут один журнал
  let turn: Promise<unknown> = Promise.resolve();
  const run = (job: () => Promise<unknown>) => { turn = turn.then(job).catch((e) => console.warn("social:", e instanceof Error ? e.message : e)); };
  const tick = () => run(async () => socialTick({ ...(await load()), subscribers: await telegramSubscribers() }));
  // проверка частая, а данные грузим, только когда серии пора: промежуток бывает меньше минуты
  const due = async (name: string) => { const s = JSON.parse(await fs.readFile(seriesPath(name), "utf8").catch(() => "null")) as Series | null; return !!s && !s.done && new Date() >= new Date(s.nextAt); };
  const series = () => { for (const name of SERIES) run(async () => { if (await due(name)) await seriesTick(await load(), new Date(), send, Math.random, name); }); };
  setTimeout(series, 60_000).unref?.();
  setInterval(series, 15_000).unref?.();
  setTimeout(tick, 90_000).unref?.();
  setInterval(tick, 30 * 60_000).unref?.();
}

/* ---------- лента для Дзена: полный текст, разметка по справке dzen.ru/help/ru/website/rss-modify.html (23.12.2026) ---------- */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const li = (items: string[]) => items.map((x) => `<li>${esc(x)}</li>`).join("");
/** Таблиц в Дзене нет — строки превращаем в список «первая ячейка: остальные» */
const block = (b: Block): string => {
  switch (b.type) {
    case "h2": return `<h2>${esc(b.text)}</h2>`;
    case "p": return `<p>${esc(b.text)}</p>`;
    case "tip": return `<blockquote>${esc(b.text)}</blockquote>`;
    case "ul": case "ol": return `<${b.type}>${li(b.items)}</${b.type}>`;
    case "table": return `<p><b>${esc(b.caption)}</b></p><ul>${li(b.rows.map(([k, ...v]) => `${k}: ${v.map((x, i) => (b.head.length > 2 ? `${b.head[i + 1].toLowerCase()} — ${x}` : x)).join("; ")}`))}</ul>`;
    default: return "";
  }
};

export function dzenFeed(list: Article[], site: string, tires: Tire[] = []): string {
  const items = list.map((a) => {
    const url = `${site}${articlePath(a)}`, share = new URL(shareImage(illustration(a, tires)) ?? "/opengraph-image.png", site).pathname;
    const body = [a.answer ? `<p>${esc(a.answer)}</p>` : "", ...a.blocks.map(block), `<p>Источники и ответы на другие вопросы — <a href="${url}">на сайте Шинтеки</a>.</p>`].join("").replace(/]]>/g, "");
    // noindex: копия в Дзене не соревнуется в поиске с нашей же статьёй — молодой домен проиграл бы
    return `<item><title>${esc(a.h1)}</title><link>${url}</link><pdalink>${url}</pdalink><guid>${url}</guid><pubDate>${new Date(a.publishedAt ?? a.createdAt).toUTCString().replace("GMT", "+0000")}</pubDate><media:rating scheme="urn:simple">nonadult</media:rating><category>format-article</category><category>noindex</category><category>comment-all</category><enclosure url="${site}${share}" type="image/${share.endsWith(".png") ? "png" : "jpeg"}"/><description>${esc(a.description)}</description><content:encoded><![CDATA[${body}]]></content:encoded></item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Шинтека: шины без лишних слов</title><link>${site}/</link><language>ru</language>
${items.join("\n")}
</channel></rss>
`;
}
