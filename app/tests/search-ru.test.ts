import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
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
import { absentBrandFor, foundSizes, landingFor, modelLandingFor, parsePartial, parseSize, searchText } from "@/app/(site)/poisk/parse";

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

describe("неполный размер: «шины 215», «215 r16», «225 17»", () => {
  const at = (id: string, width: number, profile: number, diameter: number, studded = true) => ({ ...mk(id, "ikon", "Ikon Tyres", "Ikon Autograph Ice 9", diameter, studded), width, profile }) as Tire;
  const extra = [at("a", 215, 65, 16), at("b", 215, 60, 16, false), at("c", 215, 55, 17), at("d", 225, 45, 18)];
  beforeAll(() => { LIST.push(...extra); });
  afterAll(() => { LIST.splice(-extra.length); });

  it("разбор", () => {
    expect(parsePartial("шины 215 в спб")).toEqual({ width: 215 });
    expect(parsePartial("215/65")).toEqual({ width: 215, profile: 65 });
    expect(parsePartial("215 r16")).toEqual({ width: 215, diameter: 16 });
    expect(parsePartial("215 р16")).toEqual({ width: 215, diameter: 16 });
    expect(parsePartial("225 17")).toEqual({ width: 225, diameter: 17 });
    expect(parsePartial("зимние шины r17 225")).toEqual({ width: 225, diameter: 17 });
    expect(parsePartial("215 16 радиус")).toEqual({ width: 215, diameter: 16 });
  });
  it("полный размер, номер модели и мусор — не сюда", () => {
    for (const q of ["205/55 r16", "2055516", "норд фрост 200", "шины 999", "р16", "215 99"]) expect(parsePartial(q), q).toBeNull();
  });
  it("«16 радиус» — это диаметр", () => {
    expect(parseSize("шины 16 радиус")).toEqual({ diameter: 16 });
    expect(parseSize("резина радиус 17")).toEqual({ diameter: 17 });
    expect(parseSize("колеса 15 радиуса")).toEqual({ diameter: 15 });
  });
  it("ширина не теряется, шипы и модель учитываются", () => {
    expect(ids("купить шины 215 в спб")).toEqual(["a", "b", "c"]);
    expect(ids("зимние шины 215 r16")).toEqual(["a", "b"]);
    expect(ids("шины 16 215 шипованные")).toEqual(["a"]);
    expect(ids("айс 9 225")).toEqual(["d"]);
    expect(ids("пирелли 215")).toEqual([]);
  });
  it("несколько размеров — список, один — его страница, нет ширины — страница диаметра", () => {
    expect(landingFor("шины 215")).toBeNull();
    expect(landingFor("215 r16")).toBeNull();
    expect(foundSizes(searchText("шины 215")).map((s) => s.slug)).toEqual(["215-65-r16", "215-60-r16", "215-55-r17"]);
    expect(landingFor("225 18")).toBe("/shiny/225-45-r18/");
    expect(landingFor("айс 9 225")).toBeNull();
    expect(modelLandingFor("айс 9 225")).toBeNull();
    expect(landingFor("175 r16")).toMatch(/r16\/$/);
  });
});

describe("летние модели: полное название, русские написания, «all season»", () => {
  const extra = [
    { ...mk("v1", "pirelli", "Pirelli", "Scorpion Verde All-Season SUV", 18, false), season: "summer" } as Tire,
    { ...mk("v2", "pirelli", "Pirelli", "Scorpion Verde SUV", 17, false), season: "summer" } as Tire,
  ];
  beforeAll(() => { LIST.push(...extra); });
  afterAll(() => { LIST.splice(-extra.length); });
  it("находит", () => {
    expect(ids("скорпион верде")).toEqual(["v1", "v2"]);
    expect(ids("pirelli scorpion verde all season")).toEqual(["v1"]);
    expect(ids("пирелли скорпион летние")).toEqual(["v1", "v2"]);
  });
});
