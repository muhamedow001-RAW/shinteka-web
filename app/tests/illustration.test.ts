import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Article } from "@/lib/content";
import { SCHEMES, illustration, illustrations, schemeFor, shareImage } from "@/lib/illustration";
import { STOCK } from "@/lib/post-photos";
import type { Tire } from "@/lib/types";

const tire = (id: string, brand: string, season: Tire["season"] = "winter"): Tire => ({ id, slug: id, brand, brandSlug: brand.toLowerCase(), model: "M", width: 205, profile: 55, diameter: 16, loadIndex: "94", speedIndex: "T", season, studded: true, runflat: false, dotYear: 0, price: 1, euGrip: "C", euNoise: 70, country: "", image: `https://shinteka.ru/foto/${id}-${id.repeat(10)}.jpg`, stock: [] } as unknown as Tire);
const TIRES = [tire("1", "Pirelli"), tire("2", "Ikon"), tire("3", "Gislaved")];
const published = (JSON.parse(readFileSync("content/articles.json", "utf8")) as Article[]).filter((a) => a.status === "published");

describe("картинка к материалу", () => {
  it("есть у каждого опубликованного, файл снимка на месте, подпись не пустая", () => {
    for (const a of published) {
      const i = illustration(a, TIRES)!;
      expect(i, a.slug).toBeTruthy();
      expect(i.alt.length, a.slug).toBeGreaterThan(5);
      if (i.kind === "stock") expect(existsSync(`public${i.src}`), i.src).toBe(true);
    }
  });
  it("у каждой схемы два файла: для страницы и для превью", () => {
    for (const n of Object.keys(SCHEMES)) for (const e of ["webp", "jpg"]) expect(existsSync(`public/img/stati/${n}.${e}`), `${n}.${e}`).toBe(true);
  });
  it.each([["Какое давление должно быть в шинах зимой?", "davlenie"], ["Маркировка шин: как расшифровать размер, индексы", "razmer"], ["Можно ли ездить на шипованной резине летом?", "shipy-bez"], ["Что такое шины RunFlat и можно ли ставить их", "runflat"], ["Сколько стоит шиномонтаж R17?", "montazh"], ["Герметик для шин: поможет ли при проколе", "prokol"], ["Как правильно хранить шины", "hranenie"]])("%s → %s", (h1, s) => expect(schemeFor({ slug: "a", h1 })).toBe(s));
  it("снимки для страниц на месте, соседние карточки не повторяются", () => {
    for (const n of STOCK) expect(existsSync(`public/img/stock/${n}.jpg`), n).toBe(true);
    const pics = illustrations(published, TIRES).filter((x) => x.pic.kind === "stock").map((x) => (x.pic as { src: string }).src);
    expect(pics.filter((p, i) => i > 0 && p === pics[i - 1])).toEqual([]);
  });
  it("статья о бренде — шина этого бренда из каталога; нет её — фото по теме; остальные — без случайной марки", () => {
    expect(illustration({ slug: "a", h1: "Пирелли (Pirelli) — кто производитель" }, TIRES)).toMatchObject({ kind: "photo", src: "/foto/1-1111111111.jpg", alt: "Шина Pirelli M" });
    for (const h1 of ["Viatti — кто производитель", "Китайские шины: стоит ли брать", "Самые тихие шины"]) expect(illustration({ slug: "a", h1 }, TIRES).kind).toBe("stock");
  });
  it("превью для соцсетей — JPEG, у видео превью нет", () => {
    expect(shareImage(illustration({ slug: "a", h1: "Самые тихие шины" }, TIRES))).toMatch(/^\/img\/stock\/[a-z0-9-]+\.jpg$/);
    expect(shareImage({ kind: "video", src: "/x.mp4", alt: "" })).toBeNull();
  });
});
