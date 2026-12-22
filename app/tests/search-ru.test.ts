import { describe, expect, it, vi } from "vitest";
import type { Tire } from "@/lib/types";

const mk = (id: string, brandSlug: string, brand: string, model: string, diameter: number, studded = true) =>
  ({ id, slug: id, brandSlug, brand, model, diameter, width: 205, profile: 55, studded, season: "winter", price: 5000, loadIndex: "94", speedIndex: "T" }) as unknown as Tire;
const LIST = [
  mk("1", "ikon", "Ikon Tyres", "Ikon Autograph Ice 9", 17),
  mk("2", "ikon", "Ikon Tyres", "Ikon Autograph Ice 9 SUV", 18),
  mk("3", "ikon", "Ikon Tyres", "Ikon Autograph Ice 10", 17),
  mk("4", "pirelli", "Pirelli", "W-Ice ZERO", 16),
  mk("5", "pirelli", "Pirelli", "W-Ice ZERO FRICTION", 16, false),
  mk("6", "gislaved", "Gislaved", "NORD FROST 200 ID", 16),
  mk("7", "pirelli", "Pirelli", "SCORPION WINTER", 19, false),
];
const STOCK = [{ slug: "ikon", name: "Ikon Tyres" }, { slug: "pirelli", name: "Pirelli" }, { slug: "gislaved", name: "Gislaved" }];
vi.mock("@/lib/catalog", async (orig) => ({
  ...(await orig<typeof import("@/lib/catalog")>()),
  catalog: () => LIST,
  brandsInStock: () => STOCK,
  allBrands: () => [...STOCK, { slug: "kumho", name: "Kumho" }, { slug: "formula", name: "Formula" }],
}));
import { absentBrandFor, modelLandingFor, searchText } from "@/app/(site)/poisk/parse";

const ids = (q: string) => searchText(q).map((t) => t.id).sort();

describe("поиск моделей из каталога TS по-русски", () => {
  it("находит модель", () => {
    expect(ids("пирелли айс зеро")).toEqual(["4", "5"]);
    expect(ids("купить шины пирелли айс зеро липучка")).toEqual(["5"]);
    expect(ids("гиславед норд фрост 200")).toEqual(["6"]);
    expect(ids("пирелли скорпион винтер")).toEqual(["7"]);
    expect(ids("pirelli scorpion winter")).toEqual(["7"]);
  });
  it("число — целое слово или диаметр", () => {
    expect(ids("айкон автограф айс 1")).toEqual([]);
    expect(ids("айкон автограф айс 9 18")).toEqual(["2"]);
  });
  it("одна модель — её страница; несколько, один бренд или полный размер — нет", () => {
    expect(modelLandingFor("айкон автограф айс 9")).toBe("/shiny/ikon/autograph-ice-9/");
    expect(modelLandingFor("ikon autograph ice 9 r17")).toBe("/shiny/ikon/autograph-ice-9/r17/");
    expect(modelLandingFor("пирелли айс зеро")).toBeNull();
    expect(modelLandingFor("пирелли")).toBeNull();
    expect(modelLandingFor("гиславед r16")).toBeNull();
    expect(modelLandingFor("205/55 r16")).toBeNull();
    expect(modelLandingFor("айкон автограф айс 9 205/55 r17")).toBeNull();
  });
  it("бренд не в наличии — страница бренда", () => {
    expect(absentBrandFor("кумхо винтер")).toBe("/shiny/kumho/");
    expect(absentBrandFor("пирелли формула айс")).toBe("/shiny/formula/");
    expect(absentBrandFor("абракадабра")).toBeNull();
  });
});
