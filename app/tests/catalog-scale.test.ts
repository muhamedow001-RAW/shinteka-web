import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { freshStore } from "./helpers";

let ctx: Awaited<ReturnType<typeof freshStore>>;
afterEach(() => { delete process.env.CATALOG_SOURCE; ctx.cleanup(); });

it("5 000 шин: список посадочных считается быстро и сайт не замирает", async () => {
  process.env.CATALOG_SOURCE = "ts";
  ctx = await freshStore();
  mkdirSync(ctx.dataDir, { recursive: true });
  const items = Object.fromEntries(Array.from({ length: 5000 }, (_, i) => {
    const id = String(i + 1), size = i % 400;
    return [id, {
      id, article: id, brand: `Brand ${i % 20}`, model: `Model ${i}`, title: "", supplierName: "", width: 155 + (size % 20) * 10, profile: 30 + (Math.floor(size / 20) % 10) * 5, diameter: 15 + (Math.floor(size / 200) + i) % 7,
      loadIndex: "94", speedIndex: "T", season: i % 2 ? "winter" : "summer", studded: i % 4 === 1, runflat: false, xl: false, carType: "", country: "", dotYear: null, homologation: "", images: [], rev: 1, updatedAt: "",
      offer: { id, available: true, price: 5000 + i, price4: 20000, totalQty: 8, stock: [{ kind: "supplier", qty: 8 }] },
    }];
  }));
  writeFileSync(path.join(ctx.dataDir, "ts-catalog.json"), JSON.stringify({ rev: 1, fullAt: "", deltaAt: "", items }));
  const { catalog, applyFilter } = await import("@/lib/catalog");
  expect(catalog().length).toBeGreaterThan(4000);
  // готовые выборки не меняют результат: сравниваем с честным проходом по всему списку
  for (const f of [{ brand: "brand-3", diameter: 16 }, { width: 205, profile: 55, diameter: 16 }, { diameter: 17, season: "winter" as const }]) expect(applyFilter(f)).toEqual(applyFilter(f, catalog()));
  const { landingPaths } = await import("@/app/sitemap");
  const t0 = performance.now();
  const n = landingPaths().length;
  const ms = performance.now() - t0;
  console.log(`посадочных ${n}, ${Math.round(ms)} мс`);
  expect(n).toBeGreaterThan(100);
  expect(ms).toBeLessThan(1500); // было 3,7 с
}, 30_000);
