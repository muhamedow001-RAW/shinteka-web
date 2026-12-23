import { promises as fs } from "node:fs";
import path from "node:path";
import { articlePath, type Article, type Block } from "./content";
import { MAX_API } from "./bot-max";
import { shopToken } from "./bot-telegram";
import { SITE } from "./site";

/**
 * Свои каналы: новая статья сайта → пост в Telegram-канале и канале Макс (по одному в день) и лента для Дзена (/feed/dzen.xml).
 * Это не «сетка ссылок»: каналы ведутся от имени Шинтеки и нужны читателям. Сателлиты и копии статей на чужих блогах не делаем —
 * Яндекс и Google за это понижают сайт (docs/research/backlinks-plan.md).
 * Включить: SOCIAL=1 + TELEGRAM_CHANNEL (@имя, бот — администратор канала), MAX_CHANNEL_ID, VK_GROUP_ID + VK_TOKEN (ключ сообщества
 * с правом «стена»: текст публикует, фото им загрузить нельзя). Ключи вписывает владелец: scripts/set-channels.ps1.
 * Сайта в интернете ещё нет — посты без ссылок; после запуска добавить SOCIAL_LINKS=1.
 * Реклама в Telegram с 01.01.2027 запрещена (38-ФЗ, ст. 5 ч. 10.7; ФАС, 14.12.2026), вести канал с полезными материалами можно.
 * Поэтому в очередь не попадает ничего с ценами, товаром и нашими точками — см. promo().
 */
export type Channel = "telegram" | "max" | "vk";
export const CHANNEL_NAME: Record<Channel, string> = { telegram: "Telegram", max: "Макс", vk: "ВКонтакте" };
export interface Posted { slug: string; channel: Channel; at: string }

const HOUR_FROM = 10, HOUR_TO = 20; // по Москве: ночью не публикуем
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

/** Похоже на рекламу: цена, призыв купить, наш магазин, точки, каталог или чей-то бренд в заголовке */
export const promo = (a: Article): boolean =>
  /₽|руб(?:л|\.)|шинтек|юнон|руставели|янино|купи(?:ть|те)|заказ(?:ать|ыва|ите)|в наличии|каталог|скидк|дешев|дешёв|наш(?:ем|их|ей|и|а)?\s+(?:точк|прайс|магазин|сайт|цен)|у нас/i.test(postText(a)) ||
  /сколько стоит|цен[аы]|производител|чь[её] |чей |бренд|ikon|pirelli|gislaved|viatti|cordiant|кордиант|нокиан|tunga|китайск/i.test(a.h1);

/**
 * Очередь канала по порядку. Каждый день на сайте выходит до двух материалов, а пост один, поэтому чередуем:
 * самый новый — самый старый. Так и свежее не ждёт, и ранние статьи доходят до читателя.
 */
export function socialQueue(list: Article[], posted: Posted[], channel: Channel, now: Date, limit = Infinity): Article[] {
  const mine = posted.filter((p) => p.channel === channel);
  const done = new Set(mine.map((p) => p.slug));
  const at = (a: Article) => a.publishedAt ?? a.createdAt;
  const rest = list.filter((a) => a.status === "published" && !done.has(a.slug) && !offSeason(a, now) && !promo(a)).sort((a, b) => at(b).localeCompare(at(a)));
  const out: Article[] = [];
  for (let i = mine.length; rest.length && out.length < limit; i++) out.push(i % 2 === 0 ? rest.shift()! : rest.pop()!);
  return out;
}

/** Что публиковать сейчас: первое в очереди, не больше одного поста в день и не ночью */
export function pickNext(list: Article[], posted: Posted[], channel: Channel, now: Date): Article | null {
  const t = msk(now), day = t.toISOString().slice(0, 10), hour = t.getUTCHours();
  if (hour < HOUR_FROM || hour >= HOUR_TO) return null;
  const mine = posted.filter((p) => p.channel === channel);
  if (mine.some((p) => msk(new Date(p.at)).toISOString().slice(0, 10) === day)) return null;
  return socialQueue(list, posted, channel, now, 1)[0] ?? null;
}

const cut = (s: string, n: number) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n)).replace(/[,;:—–-]\s*$/, "") + "…");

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
  return [a.h1, cut(a.answer || a.description, 500), points && points.length <= 1200 ? [head, points].filter(Boolean).join("\n") : ""].filter(Boolean).join("\n\n");
}

/** Метка источника — чтобы в Метрике было видно, какой канал приводит людей */
export const postUrl = (a: Article, channel: Channel) => `${SITE.url}${articlePath(a)}?utm_source=${channel}&utm_medium=social`;

/** Ссылки на сайт — только когда он открыт в интернете: до запуска домен не наш или не отвечает */
export const socialLinks = () => process.env.SOCIAL_LINKS === "1" && /^https:\/\//.test(SITE.url) && !/localhost|127\.0\.0\.1/.test(SITE.url);

export function postBody(channel: Channel, a: Article): object {
  const links = socialLinks();
  const button = { text: "Читать на сайте", url: postUrl(a, channel) };
  if (channel === "vk") return { owner_id: `-${process.env.VK_GROUP_ID}`, from_group: "1", message: postText(a), v: "5.199", ...(links ? { attachments: postUrl(a, channel) } : {}) };
  return channel === "telegram"
    ? { chat_id: process.env.TELEGRAM_CHANNEL, text: postText(a), link_preview_options: links ? { url: `${SITE.url}${articlePath(a)}` } : { is_disabled: true }, ...(links ? { reply_markup: { inline_keyboard: [[button]] } } : {}) }
    : { text: postText(a), ...(links ? { attachments: [{ type: "inline_keyboard", payload: { buttons: [[{ type: "link", ...button }]] } }] } : {}) };
}

async function send(channel: Channel, a: Article): Promise<boolean> {
  if (channel === "vk") {
    // ключ — в заголовке, а не в адресе: адреса попадают в журналы. ВК отвечает 200 и на ошибку, смотрим тело
    const r = await fetch("https://api.vk.com/method/wall.post", { method: "POST", headers: { Authorization: `Bearer ${process.env.VK_TOKEN}` }, body: new URLSearchParams(postBody("vk", a) as Record<string, string>), signal: AbortSignal.timeout(10_000) });
    const j = (await r.json().catch(() => null)) as { response?: { post_id?: number }; error?: { error_code?: number; error_msg?: string } } | null;
    if (j?.error) console.warn(`social: ВКонтакте отказал (${j.error.error_code}: ${j.error.error_msg})`);
    return !!j?.response?.post_id;
  }
  const tg = channel === "telegram";
  const res = await fetch(
    tg ? `https://api.telegram.org/bot${shopToken()}/sendMessage` : `${MAX_API}/messages?chat_id=${encodeURIComponent(process.env.MAX_CHANNEL_ID ?? "")}`,
    {
      method: "POST",
      headers: { "content-type": "application/json", ...(tg ? {} : { Authorization: process.env.MAX_BOT_TOKEN ?? "" }) },
      body: JSON.stringify(postBody(channel, a)),
      signal: AbortSignal.timeout(10_000),
    },
  );
  return res.ok;
}

export function socialChannels(): Channel[] {
  if (process.env.SOCIAL !== "1") return [];
  return [...(process.env.TELEGRAM_CHANNEL && shopToken() ? ["telegram" as const] : []), ...(process.env.MAX_CHANNEL_ID && process.env.MAX_BOT_TOKEN ? ["max" as const] : []), ...(/^\d+$/.test(process.env.VK_GROUP_ID ?? "") && process.env.VK_TOKEN ? ["vk" as const] : [])];
}

const file = () => path.resolve(process.cwd(), process.env.SHINTEKA_DATA_DIR || "data", "social.json");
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
export async function socialTick(list: Article[], now = new Date(), post = send): Promise<Posted[]> {
  const out: Posted[] = [];
  for (const channel of socialChannels()) {
    const posted = await readPosted();
    const a = pickNext(list, posted, channel, now);
    if (!a || !(await post(channel, a).catch(() => false))) continue;
    const row = { slug: a.slug, channel, at: now.toISOString() };
    const tmp = `${file()}.tmp`;
    await fs.mkdir(path.dirname(tmp), { recursive: true });
    await fs.writeFile(tmp, JSON.stringify([...posted, row], null, 1), "utf8");
    await fs.rename(tmp, file());
    out.push(row);
  }
  return out;
}

let started = false;
export function startSocial(load: () => Promise<Article[]>) {
  if (started || !socialChannels().length) return;
  started = true;
  const tick = () => void load().then((l) => socialTick(l)).catch((e) => console.warn("social:", e instanceof Error ? e.message : e));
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

export function dzenFeed(list: Article[], site: string): string {
  const items = list.map((a) => {
    const url = `${site}${articlePath(a)}`;
    const body = [a.answer ? `<p>${esc(a.answer)}</p>` : "", ...a.blocks.map(block), `<p>Источники и ответы на другие вопросы — <a href="${url}">на сайте Шинтеки</a>.</p>`].join("").replace(/]]>/g, "");
    // noindex: копия в Дзене не соревнуется в поиске с нашей же статьёй — молодой домен проиграл бы
    return `<item><title>${esc(a.h1)}</title><link>${url}</link><pdalink>${url}</pdalink><guid>${url}</guid><pubDate>${new Date(a.publishedAt ?? a.createdAt).toUTCString().replace("GMT", "+0000")}</pubDate><media:rating scheme="urn:simple">nonadult</media:rating><category>format-article</category><category>noindex</category><category>comment-all</category><enclosure url="${site}/opengraph-image.png" type="image/png"/><description>${esc(a.description)}</description><content:encoded><![CDATA[${body}]]></content:encoded></item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Шинтека: шины без лишних слов</title><link>${site}/</link><language>ru</language>
${items.join("\n")}
</channel></rss>
`;
}
