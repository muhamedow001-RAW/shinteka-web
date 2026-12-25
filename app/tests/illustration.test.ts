import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Article } from "@/lib/content";
import { SCHEMES, illustration, schemeFor, shareImage } from "@/lib/illustration";
import { renderArt } from "@/lib/post-image";
import type { Tire } from "@/lib/types";

const tire = (id: string, brand: string, season: Tire["season"] = "winter"): Tire => ({ id, slug: id, brand, brandSlug: brand.toLowerCase(), model: "M", width: 205, profile: 55, diameter: 16, loadIndex: "94", speedIndex: "T", season, studded: true, runflat: false, dotYear: 0, price: 1, euGrip: "C", euNoise: 70, country: "", image: `https://shinteka.ru/foto/${id}-${id.repeat(10)}.jpg`, stock: [] } as unknown as Tire);
const TIRES = [tire("1", "Pirelli"), tire("2", "Ikon"), tire("3", "Gislaved")];
const published = (JSON.parse(readFileSync("content/articles.json", "utf8")) as Article[]).filter((a) => a.status === "published");

describe("картинка к материалу", () => {
  it("есть у каждого опубликованного, файл схемы на месте, подпись не пустая", () => {
    for (const a of published) {
      const i = illustration(a, TIRES)!;
      expect(i, a.slug).toBeTruthy();
      expect(i.alt.length, a.slug).toBeGreaterThan(5);
      if (i.kind === "scheme") expect(existsSync(`public${i.src}`), i.src).toBe(true);
    }
  });
  it("у каждой схемы два файла: для страницы и для превью", () => {
    for (const n of Object.keys(SCHEMES)) for (const e of ["webp", "jpg"]) expect(existsSync(`public/img/stati/${n}.${e}`), `${n}.${e}`).toBe(true);
  });
  it.each([["Какое давление должно быть в шинах зимой?", "davlenie"], ["Маркировка шин: как расшифровать размер, индексы", "razmer"], ["Можно ли ездить на шипованной резине летом?", "shipy-bez"], ["Что такое шины RunFlat и можно ли ставить их", "runflat"], ["Сколько стоит шиномонтаж R17?", "montazh"], ["Герметик для шин: поможет ли при проколе", "prokol"], ["Как правильно хранить шины", "hranenie"]])("%s → %s", (h1, s) => expect(schemeFor({ slug: "a", h1 })).toBe(s));
  it("статья о бренде — только шина этого бренда; оценки и чужие темы — без случайной марки", () => {
    expect(illustration({ slug: "a", h1: "Пирелли (Pirelli) — кто производитель" }, TIRES)).toMatchObject({ kind: "photo", src: "/foto/1-1111111111.jpg", alt: "Шина Pirelli M" });
    expect(illustration({ slug: "a", h1: "Viatti — кто производитель" }, TIRES)!.kind).toBe("scheme");
    for (const h1 of ["Китайские шины: стоит ли брать", "Дешёвые шины в СПб", "Самые тихие шины", "Какие шины выбрать"]) expect(illustration({ slug: "a", h1 }, TIRES)!.kind).toBe("scheme");
  });
  it("к летней теме зимняя шина не попадает", () => {
    expect(illustration({ slug: "a", h1: "Летние шины для дачи" }, TIRES)!.kind).toBe("scheme");
    expect(illustration({ slug: "a", h1: "Летние шины для дачи" }, [...TIRES, tire("9", "Ikon", "summer")])).toMatchObject({ src: "/foto/9-9999999999.jpg", alt: "Летняя шина крупным планом" });
  });
  it("превью для соцсетей — JPEG, у видео превью нет", () => {
    expect(shareImage({ kind: "scheme", src: "/img/stati/akva.webp", alt: "" })).toBe("/img/stati/akva.jpg");
    expect(shareImage({ kind: "video", src: "/x.mp4", alt: "" })).toBeNull();
  });
  it("схема попадает и на картинку к посту канала", async () => {
    expect((await renderArt({ kind: "scheme", head: "Давление", scheme: "davlenie" })).length).toBeGreaterThan(40_000);
  });
});
