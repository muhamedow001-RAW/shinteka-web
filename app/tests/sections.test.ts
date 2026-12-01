import { describe, expect, it } from "vitest";
import { articlePath, listPublished, sectionOf } from "@/lib/content";

describe("рубрики материалов", () => {
  it("путь по рубрике; без рубрики — «Советы»", () => {
    expect(articlePath({ slug: "a", section: "voprosy" })).toBe("/voprosy/a/");
    expect(articlePath({ slug: "b", section: "blog" })).toBe("/blog/b/");
    expect(articlePath({ slug: "c" })).toBe("/sovety/c/");
    expect(sectionOf({})).toBe("sovety");
  });

  it("опубликованные вопросы: H1 — вопрос, есть короткий ответ, нормы — с источниками", async () => {
    const qs = await listPublished("voprosy");
    expect(qs.length).toBeGreaterThanOrEqual(6);
    for (const q of qs) {
      expect(q.section).toBe("voprosy");
      expect(q.h1.trim().endsWith("?"), q.slug).toBe(true);
      expect((q.answer ?? "").length, q.slug).toBeGreaterThan(60);
      if (/ТР ТС|ПДД|КоАП/.test(JSON.stringify(q.blocks) + q.answer)) expect(q.sources?.length, q.slug).toBeGreaterThan(0);
      for (const s of q.sources ?? []) if (s.url) expect(s.url.startsWith("https://"), s.url).toBe(true);
    }
  });

  it("«Советы» не показывают вопросы и блог", async () => {
    const sov = await listPublished("sovety");
    expect(sov.every((a) => sectionOf(a) === "sovety")).toBe(true);
    const all = await listPublished();
    expect(all.length).toBe(sov.length + (await listPublished("voprosy")).length + (await listPublished("blog")).length);
  });
});
