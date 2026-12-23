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
 * Включается на боевом сервере: SOCIAL=1 + TELEGRAM_CHANNEL (@имя, бот — администратор канала) и/или MAX_CHANNEL_ID.
 */
export type Channel = "telegram" | "max";
export interface Posted { slug: string; channel: Channel; at: string }

const HOUR_FROM = 10, HOUR_TO = 20; // по Москве: ночью не публикуем
const msk = (d: Date) => new Date(d.getTime() + 3 * 3600e3);

/** Статья не к сезону: зимой не пишем про летние шины, летом — про лёд и шипы */
export function offSeason(a: Pick<Article, "h1">, now: Date): boolean {
  const m = msk(now).getUTCMonth(); // 0 — январь
  const winter = /зим|л[её]д|льд|снег|снеж|мороз|гололед|гололёд|шип/i.test(a.h1), summer = /лет[он]/i.test(a.h1);
  if (winter && summer) return false;
  return m >= 9 || m <= 1 ? summer : m >= 3 && m <= 7 ? winter : false;
}

/** Что публиковать дальше в канале: самое свежее из ещё не опубликованного, не больше одного поста в день */
export function pickNext(list: Article[], posted: Posted[], channel: Channel, now: Date): Article | null {
  const t = msk(now), day = t.toISOString().slice(0, 10), hour = t.getUTCHours();
  if (hour < HOUR_FROM || hour >= HOUR_TO) return null;
  const mine = posted.filter((p) => p.channel === channel);
  if (mine.some((p) => msk(new Date(p.at)).toISOString().slice(0, 10) === day)) return null;
  const done = new Set(mine.map((p) => p.slug));
  const at = (a: Article) => a.publishedAt ?? a.createdAt;
  return list.filter((a) => a.status === "published" && !done.has(a.slug) && !offSeason(a, now)).sort((a, b) => at(b).localeCompare(at(a)))[0] ?? null;
}

const cut = (s: string, n: number) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n)).replace(/[,;:—–-]\s*$/, "") + "…");

/** Текст поста: вопрос, суть и 2–3 пункта — чтобы пост был полезен сам по себе, а подробности на сайте */
export function postText(a: Article): string {
  const list = a.blocks.find((b): b is Extract<Block, { type: "ul" | "ol" }> => b.type === "ul" || b.type === "ol");
  const points = (list?.items ?? []).filter((x) => x.length <= 180).slice(0, 3).map((x) => `• ${x}`);
  return [a.h1, cut(a.answer || a.description, 500), points.length >= 2 ? points.join("\n") : ""].filter(Boolean).join("\n\n");
}

/** Метка источника — чтобы в Метрике было видно, какой канал приводит людей */
export const postUrl = (a: Article, channel: Channel) => `${SITE.url}${articlePath(a)}?utm_source=${channel}&utm_medium=social`;

async function send(channel: Channel, a: Article): Promise<boolean> {
  const button = { text: "Читать на сайте", url: postUrl(a, channel) };
  const tg = channel === "telegram";
  const res = await fetch(
    tg ? `https://api.telegram.org/bot${shopToken()}/sendMessage` : `${MAX_API}/messages?chat_id=${encodeURIComponent(process.env.MAX_CHANNEL_ID ?? "")}`,
    {
      method: "POST",
      headers: { "content-type": "application/json", ...(tg ? {} : { Authorization: process.env.MAX_BOT_TOKEN ?? "" }) },
      body: JSON.stringify(tg
        ? { chat_id: process.env.TELEGRAM_CHANNEL, text: postText(a), link_preview_options: { url: `${SITE.url}${articlePath(a)}` }, reply_markup: { inline_keyboard: [[button]] } }
        : { text: postText(a), attachments: [{ type: "inline_keyboard", payload: { buttons: [[{ type: "link", ...button }]] } }] }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  return res.ok;
}

export function socialChannels(): Channel[] {
  if (process.env.SOCIAL !== "1" || !/^https:\/\//.test(SITE.url) || /localhost|127\.0\.0\.1/.test(SITE.url)) return [];
  return [...(process.env.TELEGRAM_CHANNEL && shopToken() ? ["telegram" as const] : []), ...(process.env.MAX_CHANNEL_ID && process.env.MAX_BOT_TOKEN ? ["max" as const] : [])];
}

const file = () => path.resolve(process.cwd(), process.env.SHINTEKA_DATA_DIR || "data", "social.json");
/** Нет файла — ещё ничего не публиковали; файл повреждён — ошибка: иначе канал получил бы все посты заново */
async function readPosted(): Promise<Posted[]> {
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
