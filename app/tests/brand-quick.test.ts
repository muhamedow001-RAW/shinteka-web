import { describe, expect, it } from "vitest";
import { brandVars, brandSummary, SEED_BRANDS, brandKey } from "@/lib/brands";
import { catalog } from "@/lib/catalog";
import { pageTexts } from "@/lib/texts/render";

describe("«Коротко о бренде»", async () => {
  const slug = catalog()[0].brandSlug;
  const bs = brandSummary(catalog(), slug)!;
  const about = SEED_BRANDS[brandKey(slug, SEED_BRANDS)]?.about;
  const quick = async (a?: string, points: string[] = []) => (await pageTexts("brend", brandVars(bs, a, points))).qa("quick.list");
  const q = await quick(about, ["Юнона", "Руставели"]);

  it("первый ответ — первое предложение описания", () => {
    expect(q[0].q).toBe(`Что за бренд ${bs.name}?`);
    expect(about!.startsWith(q[0].a)).toBe(true);
    expect(q[0].a).toMatch(/[.!?]$/);
  });
  it("цена и диаметры — из каталога", () => {
    const price = q.find((x) => x.q.startsWith("Сколько стоят"))!;
    expect(price.a).toContain(bs.min.toLocaleString("ru-RU"));
    expect(q.find((x) => x.q.startsWith("Какие диаметры"))!.a).toMatch(/R\d+/);
  });
  it("где купить — точки и подтверждённые факты, без выдумок", () => {
    const w = q.find((x) => x.q.startsWith("Где купить"))!.a;
    expect(w).toContain("Юнона, Руставели");
    expect(w).toContain("Оплата при получении");
    expect(w).not.toMatch(/лучш|самы|запиш|без очеред/i);
  });
  it("без описания — нет вопроса «Что за бренд»", async () => {
    expect((await quick()).some((x) => x.q.startsWith("Что за бренд"))).toBe(false);
  });
  it("новые бренды из выгрузки TS сопоставляются", () => {
    for (const s of ["nordman", "tunga", "torero", "attar", "zeta-tyres", "pace"]) expect(SEED_BRANDS[brandKey(s, SEED_BRANDS)]).toBeTruthy();
  });
});
