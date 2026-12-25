import { promises as fs } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { Article, Block } from "./content";
import { getPhoto, imageType } from "./photos";
import { stockFor, type Stock } from "./post-photos";
import type { Tire } from "./types";

/**
 * Картинка к посту в канале (владелец 25.12: «без медиа успех минимальный»). Рисуется из того же, что и текст:
 * фото шин из каталога, цены, прайс, таблица из статьи. На обложке — настоящее фото по теме (lib/stock.ts).
 * В списке с ценами все строки одинаковы: выделенный товар — это уже реклама (скилл post-publishing).
 */
export interface ArtRow { name: string; note?: string; value: string; photo?: string }
export type Art =
  | { kind: "list"; head: string; sub: string; rows: ArtRow[]; foot: string; stock?: Stock }
  | { kind: "table"; head: string; cols: string[]; rows: string[][]; stock?: Stock }
  /** cover — обложка поста: фото во весь кадр и заголовок */
  | { kind: "cover"; head: string; stock: Stock; sub?: string }
  /** shot — просто хороший снимок, без надписей */
  | { kind: "shot"; stock: Stock };

export const ART_W = 1080, ART_H = 1350;
const GRAPHITE = "#1F2933", YELLOW = "#F2B705", LINE = "#E4E7EB", MUTED = "#52606D";

/** Кадры поста: обложка, чистый снимок и таблица, если она есть в статье (владелец 25.12: медиа может быть несколько) */
export function articleArts(a: Article, used?: ReadonlySet<string>): Art[] {
  const [first, second] = stockFor(a, used), head = artHead(a.h1);
  const table = a.blocks.find((b): b is Extract<Block, { type: "table" }> => b.type === "table" && fits(b));
  return [{ kind: "cover", head, stock: first }, { kind: "shot", stock: second }, ...(table ? [{ kind: "table" as const, head: table.caption && table.caption.length <= 70 ? table.caption : head, cols: table.head, rows: table.rows, stock: first }] : [])];
}

/** Имя файла фото из адреса карточки: «…/foto/123-abc.jpg» → «123-abc.jpg» */
const photoName = (t: Pick<Tire, "image">) => t.image?.split("/foto/")[1];
export const tirePhoto = photoName;

/** Заголовок картинки: до двоеточия, если это уже законченная мысль; иначе целиком */
export function artHead(h1: string): string {
  const head = h1.split(/: /)[0];
  return head.length >= 14 ? head : h1;
}

const fits = (b: Extract<Block, { type: "table" }>) => b.head.length <= 3 && b.rows.length >= 2 && b.rows.length <= 7 && [b.head, ...b.rows].every((r) => r.every((c, i) => c.length <= (i ? 34 : 38)));

const font = (w: number) => fs.readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), "assets", "fonts", `GolosText-${w}.ttf`));
interface Pic { src: string; white: boolean }
/** Снимки JPEG в каталоге — шина на белом фоне, PNG — снимок на складе во весь кадр */
async function pic(name?: string): Promise<Pic | null> {
  const b = name ? await getPhoto(name) : null, type = b && imageType(b);
  return b && (type === "image/jpeg" || type === "image/png") ? { src: `data:${type};base64,${b.toString("base64")}`, white: type === "image/jpeg" } : null;
}

/** Файлов может не быть (их качает tools/stock/get.sh): обложка тогда без фото, чистый снимок пропускаем */
const stockFile = (n: Stock) => fs.readFile(path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.SHINTEKA_DATA_DIR || "data", "stock", `${n}.jpg`)).catch(() => null);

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

/** Шапка таблиц и прайса: заголовок поверх фото, чтобы кадр не был «текстом на сером» */
const Head = ({ text, sub, src, h }: { text: string; sub?: string; src: string; h: number }) => (
  <div style={{ display: "flex", position: "relative", width: ART_W, height: h, background: GRAPHITE, overflow: "hidden" }}>
    {src ? <img alt="" src={src} width={ART_W} height={ART_H} style={{ position: "absolute", left: 0, top: Math.round((h - ART_H) * 0.6) }} /> : null}
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: ART_W, height: h, background: "linear-gradient(0deg, rgba(15,21,27,0.94) 0%, rgba(15,21,27,0.62) 55%, rgba(15,21,27,0.12) 100%)" }} />
    <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: 56, bottom: 32, width: ART_W - 112, color: "#fff" }}>
      <div style={{ display: "flex", fontSize: headSize(text, 72), fontWeight: 700, lineHeight: 1.08 }}>{text}</div>
      {sub ? <div style={{ display: "flex", fontSize: 32, marginTop: 12, color: "#E4E7EB" }}>{sub}</div> : null}
    </div>
  </div>
);

function List({ art, pics, src }: { art: Extract<Art, { kind: "list" }>; pics: (Pic | null)[]; src: string }) {
  const photos = pics.some(Boolean), n = art.rows.length;
  // модели — плиткой с фото (одинаковые ячейки), прайс — строками
  const cols = n <= 4 ? 2 : n <= 9 ? 3 : 4, lines = Math.ceil(n / cols), cell = Math.floor((ART_W - 96) / cols), h = Math.floor(920 / lines), low = cols === 4 ? 96 : 112;
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#fff" }}>
      <Head text={art.head} sub={art.sub} src={src} h={photos ? 300 : n > 6 ? 380 : 560} />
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
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "12px 56px 0", justifyContent: "center" }}>
          {art.rows.map((r, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", height: Math.min(150, Math.floor((n > 6 ? 820 : 640) / n)), borderBottom: i < n - 1 ? `2px solid ${LINE}` : "none" }}>
              <div style={{ display: "flex", fontSize: n > 8 ? 38 : 42, color: GRAPHITE, width: r.note === undefined ? 660 : 288, lineHeight: 1.15 }}>{r.name}</div>
              <div style={{ display: "flex", justifyContent: "flex-end", width: r.note === undefined ? 308 : 330, fontSize: n > 8 ? 40 : 46, fontWeight: 700, color: GRAPHITE }}>{r.value}</div>
              {r.note === undefined ? null : <div style={{ display: "flex", justifyContent: "flex-end", width: 350, fontSize: n > 8 ? 40 : 46, fontWeight: 700, color: MUTED }}>{r.note}</div>}
            </div>
          ))}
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

function Table({ art, src }: { art: Extract<Art, { kind: "table" }>; src: string }) {
  const n = art.rows.length, w = art.cols.length === 3 ? [36, 32, 32] : [46, 54];
  const row = (cells: string[], head: boolean, last: boolean, key: number) => (
    <div key={key} style={{ display: "flex", alignItems: "center", minHeight: head ? 84 : Math.min(160, Math.floor((n > 5 ? 720 : 640) / n)), borderBottom: last ? "none" : `${head ? 4 : 2}px solid ${head ? YELLOW : LINE}` }}>
      {cells.map((c, i) => <div key={i} style={{ display: "flex", width: `${w[i]}%`, paddingRight: 20, fontSize: head ? 30 : art.cols.length === 3 ? 34 : 38, lineHeight: 1.2, fontWeight: !head && i > 0 ? 700 : 400, color: head ? MUTED : GRAPHITE }}>{c}</div>)}
    </div>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#fff" }}>
      <Head text={art.head} src={src} h={n > 5 ? 340 : 460} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px 56px 0", justifyContent: "center" }}>{row(art.cols, true, false, -1)}{art.rows.map((r, i) => row(r, false, i === n - 1, i))}</div>
      <Foot />
    </div>
  );
}

/** Снимок виден целиком, заголовок внизу на затемнении */
function Cover({ art, src }: { art: Extract<Art, { kind: "cover" }>; src: string }) {
  return (
    <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", background: GRAPHITE, overflow: "hidden" }}>
      {src ? <img alt="" src={src} width={ART_W} height={ART_H} style={{ position: "absolute", left: 0, top: 0 }} /> : null}
      <div style={{ display: "flex", position: "absolute", left: 0, bottom: 0, width: ART_W, height: 800, background: "linear-gradient(0deg, rgba(10,14,18,0.95) 0%, rgba(10,14,18,0.78) 40%, rgba(10,14,18,0) 100%)" }} />
      <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: 60, bottom: 64, width: ART_W - 120, color: "#fff" }}>
        <div style={{ display: "flex", fontSize: art.head.length > 60 ? 72 : art.head.length > 40 ? 82 : 100, fontWeight: 700, lineHeight: 1.05 }}>{art.head}</div>
        {art.sub ? <div style={{ display: "flex", fontSize: 44, marginTop: 20, color: YELLOW, fontWeight: 700 }}>{art.sub}</div> : null}
      </div>
      <div style={{ display: "flex", position: "absolute", left: 48, top: 48, padding: "12px 26px 12px 12px", borderRadius: 18, background: "rgba(10,14,18,0.6)" }}><Logo dark /></div>
    </div>
  );
}
/* eslint-enable @next/next/no-img-element */

/** Кадр 1080×1350: PNG, а чистый снимок — как есть (JPEG). Фото не загрузились — рисуем то же без них */
export async function renderArt(art: Art): Promise<Buffer> {
  const photo = art.stock ? await stockFile(art.stock) : null;
  if (art.kind === "shot") {
    if (!photo) throw new Error(`нет файла data/stock/${art.stock}.jpg`);
    return photo;
  }
  const [regular, bold] = await Promise.all([font(400), font(700)]), src = photo ? `data:image/jpeg;base64,${photo.toString("base64")}` : "";
  const body = art.kind === "cover" ? <Cover art={art} src={src} /> : art.kind === "table" ? <Table art={art} src={src} /> : <List art={art} pics={await Promise.all(art.rows.map((r) => pic(r.photo)))} src={src} />;
  const res = new ImageResponse(<div style={{ display: "flex", width: "100%", height: "100%", fontFamily: "Golos" }}>{body}</div>, {
    width: ART_W, height: ART_H,
    fonts: [{ name: "Golos", data: regular, weight: 400, style: "normal" }, { name: "Golos", data: bold, weight: 700, style: "normal" }],
  });
  return Buffer.from(await res.arrayBuffer());
}
