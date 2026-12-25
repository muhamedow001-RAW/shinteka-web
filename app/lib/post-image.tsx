import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { Article, Block } from "./content";
import { schemeFor } from "./illustration";
import { getPhoto, imageType } from "./photos";
import type { Tire } from "./types";

/**
 * Картинка к посту в канале (владелец 25.12: «без медиа успех минимальный»). Рисуется из того же, что и текст:
 * фото шин из каталога, цены, прайс, таблица из статьи. Чужих и сгенерированных снимков здесь нет.
 * В списке с ценами все строки одинаковы: выделенный товар — это уже реклама (скилл post-publishing).
 */
export interface ArtRow { name: string; note?: string; value: string; photo?: string }
export type Art =
  | { kind: "list"; head: string; sub: string; rows: ArtRow[]; foot: string; photos?: string[] }
  | { kind: "table"; head: string; cols: string[]; rows: string[][] }
  /** scheme — схема из public/img/stati, та же, что в статье на сайте */
  | { kind: "scheme"; head: string; scheme: string }
  /** photos — кандидаты по порядку; rim — нужен снимок колеса с диском */
  | { kind: "photo"; head: string; photos: string[]; rim?: boolean }
  /** photos — только затемнённый фон */
  | { kind: "text"; head: string; text: string; photos?: string[] };

export const ART_W = 1080, ART_H = 1350;
const GRAPHITE = "#1F2933", YELLOW = "#F2B705", LINE = "#E4E7EB", MUTED = "#52606D";

/** Имя файла фото из адреса карточки: «…/foto/123-abc.jpg» → «123-abc.jpg» */
const photoName = (t: Pick<Tire, "image">) => t.image?.split("/foto/")[1];
export const tirePhoto = photoName;

/** Заголовок картинки: до двоеточия, если это уже законченная мысль; иначе целиком */
export function artHead(h1: string): string {
  const head = h1.split(/: /)[0];
  return head.length >= 14 ? head : h1;
}

const cutText = (t: string) => t.match(/^.{20,260}?[.!?](?=\s|$)/)?.[0] ?? t.slice(0, 260);
const fits = (b: Extract<Block, { type: "table" }>) => b.head.length <= 3 && b.rows.length >= 2 && b.rows.length <= 7 && [b.head, ...b.rows].every((r) => r.every((c, i) => c.length <= (i ? 34 : 38)));

/** Что нарисовать к статье: короткая таблица из неё, иначе фото шины по теме, иначе сама суть крупно */
export function articleArt(a: Article, tires: Tire[]): Art {
  const head = artHead(a.h1);
  const summer = /лет[оня]/i.test(a.h1) && !/зим|шип|липуч/i.test(a.h1);
  const studs = /шип/i.test(a.h1) ? true : /липуч/i.test(a.h1) ? false : null;
  // зимняя шина на картинке к летней теме обманывает: лучше без фото
  const photos = photoPool(tires.filter((t) => (summer ? t.season === "summer" : true) && (studs === null || t.studded === studs)), a.slug);
  const table = a.blocks.find((b): b is Extract<Block, { type: "table" }> => b.type === "table" && fits(b));
  const scheme = schemeFor(a);
  if (scheme) return { kind: "scheme", head, scheme };
  if (table) return { kind: "table", head, cols: table.head, rows: table.rows };
  // «Самые тихие шины» над снимком одной модели — уже похвала этой модели (реклама) и часто неправда: там только суть
  const praise = /сам(?:ые|ая|ый|ое) |лучш|тих|дешёв|дешев|надёжн|надежн|рейтинг|как(?:ие|ую|ая) .*(?:выбрать|купить)/i.test(a.h1);
  return photos.length && !praise ? { kind: "photo", head, photos, rim: /диск|болт|гаек|гайк|кольц/i.test(a.h1) } : { kind: "text", head, ...(photos.length ? { photos } : {}), text: (a.answer || a.description).match(/^.{90,260}?[.!?](?=\s|$)/)?.[0] ?? cutText(a.answer || a.description) };
}

/** Фото легковых шин каталога в порядке, который зависит от поста: у разных постов разные снимки, у одного — всегда тот же */
export function photoPool(tires: Tire[], seed: string): string[] {
  // хвост имени — метка снимка: у разных размеров одной модели он общий, такие повторы не нужны
  const all = tires.filter((t) => !t.lightTruck).map(photoName).filter((n): n is string => !!n).sort();
  const names = [...new Map(all.map((n) => [n.split("-").at(-1), n])).values()];
  const from = names.length ? parseInt(createHash("md5").update(seed).digest("hex").slice(0, 8), 16) % names.length : 0;
  return [...names.slice(from), ...names.slice(0, from)];
}

const font = (w: number) => fs.readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), "assets", "fonts", `GolosText-${w}.ttf`));
interface Pic { src: string; white: boolean }
/** Снимки JPEG в каталоге — шина на белом фоне, PNG — снимок на складе во весь кадр */
async function pic(name?: string): Promise<Pic | null> {
  const b = name ? await getPhoto(name) : null, type = b && imageType(b);
  return b && (type === "image/jpeg" || type === "image/png") ? { src: `data:${type};base64,${b.toString("base64")}`, white: type === "image/jpeg" } : null;
}

/** Первый подходящий снимок: white — на белом фоне, там колесо с диском; иначе со склада, там марка шины не бросается в глаза. Нет такого — любой */
async function firstPic(names: string[], white: boolean): Promise<Pic | null> {
  let any: Pic | null = null;
  for (const n of names) {
    const p = await pic(n);
    if (p?.white === white) return p;
    any ??= p;
  }
  return any;
}

const Logo = ({ dark }: { dark?: boolean }) => (
  <div style={{ display: "flex", alignItems: "center" }}>
    <div style={{ display: "flex", width: 56, height: 56, borderRadius: 12, background: dark ? YELLOW : GRAPHITE, alignItems: "center", justifyContent: "center" }}>
      <svg width="31" height="33" viewBox="0 0 62 66" fill={dark ? GRAPHITE : YELLOW}><polygon points="0,5 13,0 13,66 0,66" /><polygon points="24.5,0 37.5,5 37.5,66 24.5,66" /><polygon points="49,5 62,0 62,66 49,66" /><rect x="0" y="55" width="62" height="11" /></svg>
    </div>
    <div style={{ display: "flex", marginLeft: 16, fontSize: 34, fontWeight: 700, color: dark ? "#fff" : GRAPHITE }}>Шинтека</div>
  </div>
);
const headSize = (s: string, big: number) => Math.round(big * Math.min(1, Math.sqrt(46 / Math.max(46, s.length))));
/* eslint-disable @next/next/no-img-element -- это картинка, а не страница: next/image здесь не работает */

function List({ art, pics, back }: { art: Extract<Art, { kind: "list" }>; pics: (Pic | null)[]; back: Pic | null }) {
  const photos = pics.some(Boolean), n = art.rows.length;
  // модели — плиткой с фото (одинаковые ячейки), прайс — строками
  const cols = n <= 4 ? 2 : n <= 9 ? 3 : 4, lines = Math.ceil(n / cols), cell = Math.floor((ART_W - 96) / cols), h = Math.floor(970 / lines), low = cols === 4 ? 96 : 112;
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#fff" }}>
      <div style={{ display: "flex", flexDirection: "column", background: GRAPHITE, padding: "44px 56px 40px", color: "#fff" }}>
        <div style={{ display: "flex", fontSize: headSize(art.head, photos ? 70 : 76), fontWeight: 700, lineHeight: 1.08 }}>{art.head}</div>
        <div style={{ display: "flex", fontSize: 34, marginTop: 14, color: "#CBD2D9" }}>{art.sub}</div>
      </div>
      {photos ? (
        <div style={{ display: "flex", flexWrap: "wrap", flex: 1, padding: "10px 48px 0", alignContent: "center" }}>
          {art.rows.map((r, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: cell, height: h, padding: "2px 8px" }}>
              {pics[i] ? <img alt="" src={pics[i]!.src} width={Math.min(cell - 16, h - low - 12)} height={Math.min(cell - 16, h - low - 12)} style={{ objectFit: pics[i]!.white ? "contain" : "cover", borderRadius: 10 }} /> : <div style={{ display: "flex", height: h - low - 12 }} />}
              <div style={{ display: "flex", justifyContent: "center", textAlign: "center", fontSize: cols === 4 ? 21 : 24, lineHeight: 1.15, height: cols === 4 ? 50 : 58, color: MUTED, marginTop: 4, overflow: "hidden" }}>{r.name}</div>
              <div style={{ display: "flex", fontSize: cols === 4 ? 32 : 38, fontWeight: 700, color: GRAPHITE }}>{r.value}</div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px 56px 0", justifyContent: back ? "flex-start" : "center" }}>
          {art.rows.map((r, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", height: Math.min(back ? 116 : 140, Math.floor(860 / n)), borderBottom: i < n - 1 ? `2px solid ${LINE}` : "none" }}>
              <div style={{ display: "flex", fontSize: n > 8 ? 38 : 42, color: GRAPHITE, width: r.note === undefined ? 660 : 288, lineHeight: 1.15 }}>{r.name}</div>
              <div style={{ display: "flex", justifyContent: "flex-end", width: r.note === undefined ? 308 : 330, fontSize: n > 8 ? 40 : 46, fontWeight: 700, color: GRAPHITE }}>{r.value}</div>
              {r.note === undefined ? null : <div style={{ display: "flex", justifyContent: "flex-end", width: 350, fontSize: n > 8 ? 40 : 46, fontWeight: 700, color: MUTED }}>{r.note}</div>}
            </div>
          ))}
          {back ? <div style={{ display: "flex", flex: 1, marginTop: 20, marginBottom: 32, borderRadius: 16, overflow: "hidden", position: "relative" }}><img alt="" src={back.src} width={968} height={1452} style={{ position: "absolute", left: 0, top: -360 }} /></div> : null}
        </div>
      )}
      <Foot text={art.foot} />
    </div>
  );
}
const Foot = ({ text }: { text?: string }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 56px 40px", height: 110 }}>
    <Logo />
    <div style={{ display: "flex", fontSize: 28, color: MUTED }}>{text ?? "Шины и шиномонтаж, Петербург"}</div>
  </div>
);

function Table({ art }: { art: Extract<Art, { kind: "table" }> }) {
  const n = art.rows.length, w = art.cols.length === 3 ? [36, 32, 32] : [46, 54];
  const row = (cells: string[], head: boolean, last: boolean, key: number) => (
    <div key={key} style={{ display: "flex", alignItems: "center", minHeight: head ? 84 : Math.min(150, Math.floor((art.head.length > 34 ? 700 : 760) / n)), borderBottom: last ? "none" : `${head ? 4 : 2}px solid ${head ? YELLOW : LINE}` }}>
      {cells.map((c, i) => <div key={i} style={{ display: "flex", width: `${w[i]}%`, paddingRight: 20, fontSize: head ? 30 : art.cols.length === 3 ? 34 : 38, lineHeight: 1.2, fontWeight: !head && i > 0 ? 700 : 400, color: head ? MUTED : GRAPHITE }}>{c}</div>)}
    </div>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#fff" }}>
      <div style={{ display: "flex", background: GRAPHITE, color: "#fff", padding: "48px 56px", fontSize: headSize(art.head, 74), fontWeight: 700, lineHeight: 1.12 }}>{art.head}</div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px 56px 0", justifyContent: "center" }}>{row(art.cols, true, false, -1)}{art.rows.map((r, i) => row(r, false, i === n - 1, i))}</div>
      <Foot />
    </div>
  );
}

function Photo({ head, pic: p }: { head: string; pic: Pic }) {
  if (p.white) return (
    <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", background: "#fff", overflow: "hidden" }}>
      <img alt="" src={p.src} width={1240} height={1240} style={{ position: "absolute", left: 40, top: 270 }} />
      <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: ART_W, minHeight: 330, padding: "52px 56px 44px", background: GRAPHITE, color: "#fff", fontSize: headSize(head, 82), fontWeight: 700, lineHeight: 1.1, alignItems: "center" }}>{head}</div>
      <div style={{ display: "flex", position: "absolute", left: 56, bottom: 48 }}><Logo /></div>
    </div>
  );
  return (
    <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", background: GRAPHITE, overflow: "hidden" }}>
      <img alt="" src={p.src} width={ART_W} height={1620} style={{ position: "absolute", left: 0, top: -60 }} />
      <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: ART_W, height: 620, background: "linear-gradient(180deg, rgba(31,41,51,0.94) 0%, rgba(31,41,51,0.82) 55%, rgba(31,41,51,0) 100%)" }} />
      <div style={{ display: "flex", position: "absolute", left: 56, top: 56, width: ART_W - 112, color: "#fff", fontSize: headSize(head, 84), fontWeight: 700, lineHeight: 1.1 }}>{head}</div>
      <div style={{ display: "flex", position: "absolute", left: 0, bottom: 0, width: ART_W, height: 220, background: "linear-gradient(0deg, rgba(31,41,51,0.9) 0%, rgba(31,41,51,0) 100%)" }} />
      <div style={{ display: "flex", position: "absolute", left: 56, bottom: 48 }}><Logo dark /></div>
    </div>
  );
}

/** Схема на светлом фоне, заголовок сверху на графите */
const Scheme = ({ head, src }: { head: string; src: string }) => (
  <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#F5F7FA" }}>
    <div style={{ display: "flex", alignItems: "center", background: GRAPHITE, color: "#fff", padding: "52px 56px", minHeight: 330, fontSize: headSize(head, 84), fontWeight: 700, lineHeight: 1.12 }}>{head}</div>
    <div style={{ display: "flex", flex: 1, alignItems: "center" }}><img alt="" src={src} width={ART_W} height={608} /></div>
    <Foot />
  </div>
);
/** Фон — правый край складского снимка: стопки шин, без самой модели */
const Text = ({ art, back }: { art: { head: string; text: string }; back: Pic | null }) => (
  <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", background: GRAPHITE, color: "#fff", overflow: "hidden" }}>
    {back ? <img alt="" src={back.src} width={4320} height={6480} style={{ position: "absolute", left: ART_W - 4320, top: -1500 }} /> : null}
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: ART_W, height: ART_H, background: "rgba(31,41,51,0.74)" }} />
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: ART_W, height: ART_H, flexDirection: "column", justifyContent: "space-between", padding: "64px 56px 48px" }}>
      <div style={{ display: "flex", fontSize: headSize(art.head, 96), fontWeight: 700, lineHeight: 1.1 }}>{art.head}</div>
      <div style={{ display: "flex", fontSize: art.text.length > 170 ? 46 : 54, lineHeight: 1.38, borderLeft: `8px solid ${YELLOW}`, paddingLeft: 36 }}>{art.text}</div>
      <Logo dark />
    </div>
  </div>
);
/* eslint-enable @next/next/no-img-element */

/** PNG 1080×1350. Фото не загрузились — рисуем то же без них */
export async function renderArt(art: Art): Promise<Buffer> {
  const [regular, bold] = await Promise.all([font(400), font(700)]);
  const pics = art.kind === "list" ? await Promise.all(art.rows.map((r) => pic(r.photo))) : [];
  const one = art.kind === "photo" ? await firstPic(art.photos, !!art.rim) : (art.kind === "list" || art.kind === "text") && art.photos ? await firstPic(art.photos, false) : null;
  const scheme = art.kind === "scheme" && /^[a-z-]+$/.test(art.scheme) ? `data:image/jpeg;base64,${(await fs.readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "img", "stati", `${art.scheme}.jpg`))).toString("base64")}` : "";
  const body = scheme ? <Scheme head={art.head} src={scheme} /> : art.kind === "list" ? <List art={art} pics={pics} back={one && !one.white ? one : null} /> : art.kind === "table" ? <Table art={art} /> : art.kind === "photo" && one ? <Photo head={art.head} pic={one} /> : <Text art={{ head: art.head, text: art.kind === "text" ? art.text : "" }} back={one && !one.white ? one : null} />;
  const res = new ImageResponse(<div style={{ display: "flex", width: "100%", height: "100%", fontFamily: "Golos" }}>{body}</div>, {
    width: ART_W, height: ART_H,
    fonts: [{ name: "Golos", data: regular, weight: 400, style: "normal" }, { name: "Golos", data: bold, weight: 700, style: "normal" }],
  });
  return Buffer.from(await res.arrayBuffer());
}
