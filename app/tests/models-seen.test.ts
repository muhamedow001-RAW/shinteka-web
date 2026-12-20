import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { freshStore, mskDay } from "./helpers";
import type { Tire } from "@/lib/types";

const tire = (p: Partial<Tire>): Tire => ({
  id: "1", slug: "s1", brand: "Ikon Tyres", brandSlug: "ikon", model: "Ikon Autograph Ice 9", width: 205, profile: 55, diameter: 16,
  loadIndex: "94", speedIndex: "T", season: "winter", studded: true, runflat: false, dotYear: 0, price: 9000,
  euGrip: "C", euNoise: 70, country: "", stock: [], ...p,
});
const three = [tire({ id: "1" }), tire({ id: "2", diameter: 17 }), tire({ id: "3", diameter: 18, model: "Ikon Autograph Ice 9 SUV" })];
const other = [tire({ id: "9", model: "Ikon Character Ice 8", price: 7000 }), tire({ id: "10", brand: "Pirelli", brandSlug: "pirelli", model: "W-Ice ZERO FRICTION", studded: false, price: 5000 })];

describe("память о моделях", () => {
  let ctx: Awaited<ReturnType<typeof freshStore>>;
  let m: typeof import("@/lib/models-seen");
  beforeEach(async () => {
    ctx = await freshStore();
    m = await import("@/lib/models-seen");
  });
  afterEach(() => ctx.cleanup());

  it("модель ушла из каталога — страница остаётся, индексируется и есть в карте сайта", () => {
    m.rememberModels(three);
    expect(m.goneModel("ikon", "autograph-ice-9", three)).toBeNull(); // в наличии — обычная страница
    m.rememberModels(other);
    const gone = m.goneModel("ikon", "autograph-ice-9", other)!;
    expect(gone).toMatchObject({ count: 3, hasSuv: true, sizes: ["205/55 R16", "205/55 R17", "205/55 R18"] });
    expect(m.modelPages(other).map((x) => x.path)).toEqual(["/shiny/ikon/autograph-ice-9/"]); // модели с 1 позицией не индексируем
    expect(m.goneModel("ikon", "net-takoy", other)).toBeNull();
  });

  it("осталась одна позиция из трёх — индексация не мигает", () => {
    m.rememberModels(three);
    expect(m.modelIndexable({ brandSlug: "ikon", slug: "autograph-ice-9", items: three.slice(0, 1) })).toBe(true);
    expect(m.modelIndexable({ brandSlug: "ikon", slug: "character-ice-8", items: other.slice(0, 1) })).toBe(false);
  });

  it("карточка проданной шины ведёт на страницу модели", () => {
    m.rememberModels(three);
    const card = "ikon-tyres-ikon-autograph-ice-9-suv-225-50-r17-98t-777";
    expect(m.modelPathOfCard(card, three)).toBe("/shiny/ikon/autograph-ice-9/");
    expect(m.modelPathOfCard(card, other)).toBe("/shiny/ikon/autograph-ice-9/");
    expect(m.modelPathOfCard("chuzhoy-brend-225-50-r17-98t-777", other)).toBeNull();
    expect(m.modelPathOfCard("chto-ugodno", other)).toBeNull();
  });

  it("чем заменить: сначала тот же бренд и тот же тип", () => {
    m.rememberModels(three);
    const gone = m.goneModel("ikon", "autograph-ice-9", other)!;
    expect(m.similarModels(gone, other).map((x) => x.slug)).toEqual(["character-ice-8", "w-ice-zero-friction"]);
  });

  it("год без поступлений — страницы нет; битый файл не роняет сайт", async () => {
    m.rememberModels(three, mskDay(-400));
    expect(m.goneModel("ikon", "autograph-ice-9", other)).toBeNull();
    expect(m.modelPages(other)).toEqual([]);
    mkdirSync(ctx.dataDir, { recursive: true });
    writeFileSync(path.join(ctx.dataDir, "models-seen.json"), "{");
    expect(m.modelPages(other)).toEqual([]);
  });
});
