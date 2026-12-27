import { existsSync, mkdirSync, readFileSync, readdirSync, utimesSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { freshStore } from "./helpers";

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const SRC = "https://pics.example.ru/images/77_1.jpg";
let ctx: Awaited<ReturnType<typeof freshStore>>;
let photos: typeof import("@/lib/photos");
let name: string;

const writeCatalog = (images: string[]) => {
  mkdirSync(ctx.dataDir, { recursive: true });
  writeFileSync(path.join(ctx.dataDir, "ts-catalog.json"), JSON.stringify({ items: { 77: {
    id: "77", article: "77", brand: "Ikon Tyres", model: "Ice", title: "", width: 205, profile: 55, diameter: 16, loadIndex: "94", speedIndex: "T", season: "winter",
    studded: true, runflat: false, xl: false, carType: "", country: "", dotYear: null, homologation: "", images, rev: 1, updatedAt: "",
    offer: { id: "77", available: true, price: 7000, price4: 28000, totalQty: 4, stock: [{ kind: "supplier", qty: 4 }] } } } }));
};

beforeEach(async () => {
  vi.stubEnv("CATALOG_SOURCE", "ts");
  vi.stubEnv("TS_API_URL", "");
  vi.stubEnv("IMAGE_HOSTS", "https://pics.example.ru");
  ctx = await freshStore();
  writeCatalog([SRC]);
  photos = await import("@/lib/photos");
  name = (await import("@/lib/photo-url")).photoFile("77", SRC);
  const { shared } = await import("@/lib/shared");
  shared("photos.failed", () => new Map()).clear();
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); ctx.cleanup(); });

describe("фото шин со своего адреса", () => {
  it("в каталоге сайта нет адреса поставщика", async () => {
    const { tsCatalog } = await import("@/lib/catalog-source");
    expect(tsCatalog()![0].image).toMatch(new RegExp(`/foto/${name.replace(".", "\\.")}$`));
    expect(JSON.stringify(tsCatalog())).not.toContain("example.ru");
  });

  it("скачивается один раз, дальше — с диска, даже если источник пропал", async () => {
    const f = vi.fn(async () => new Response(JPG));
    vi.stubGlobal("fetch", f);
    const both = await Promise.all([photos.getPhoto(name), photos.getPhoto(name)]);
    expect(both.map((b) => b?.length)).toEqual([7, 7]);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("нет связи"); }));
    expect((await photos.getPhoto(name))?.equals(JPG)).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("чужие имена, пути и хосты не открываются", async () => {
    const f = vi.fn(async () => new Response(JPG));
    vi.stubGlobal("fetch", f);
    for (const bad of ["../orders.json", "..%2Forders.json", "77-0000000000.jpg", "a/b.jpg", ""]) expect(await photos.getPhoto(bad)).toBeNull();
    expect(f).not.toHaveBeenCalled();
    for (const u of ["http://pics.example.ru/a.jpg", "https://pics.example.ru:8443/a.jpg", "https://pics.example.ru.evil.ru/a.jpg", "https://127.0.0.1/a.jpg", "https://pics.example.ru@evil.ru/a.jpg", "мусор"]) expect(photos.allowedSource(u)).toBe(false);
    expect(photos.allowedSource(SRC)).toBe(true);
    vi.stubEnv("IMAGE_HOSTS", "https://*.example.ru");
    expect(photos.allowedSource(SRC)).toBe(true);
    expect(photos.allowedSource("https://badexample.ru/a.jpg")).toBe(false);
  });

  it("не картинка или сбой → нет фото, и источник не дёргаем при каждом показе", async () => {
    const f = vi.fn(async () => new Response("<svg onload=alert(1)>", { headers: { "content-type": "image/jpeg" } }));
    vi.stubGlobal("fetch", f);
    expect(await photos.getPhoto(name)).toBeNull();
    expect(await photos.getPhoto(name)).toBeNull();
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("слишком большой файл не принимаем, даже если размер не объявлен", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(Buffer.concat([JPG, Buffer.alloc(5_000_001)]))));
    expect(await photos.getPhoto(name)).toBeNull();
  });

  it("после обмена скачиваем недостающее, а фото ушедших шин убираем через 90 дней", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JPG)));
    const dir = path.join(ctx.dataDir, "photos");
    mkdirSync(dir, { recursive: true });
    for (const [f, days] of [["1-aaaaaaaaaa.jpg", 100], ["2-bbbbbbbbbb.jpg", 5]] as const) {
      writeFileSync(path.join(dir, f), JPG);
      const at = new Date(Date.now() - days * 24 * 3600e3);
      utimesSync(path.join(dir, f), at, at);
    }
    expect(await photos.warmPhotos()).toEqual({ loaded: 1, missing: 0 });
    expect(readdirSync(dir).sort()).toEqual(["2-bbbbbbbbbb.jpg", name].sort());
    expect(existsSync(path.join(dir, "1-aaaaaaaaaa.jpg"))).toBe(false);
  });

  it("один сервер лежит — фото с другого всё равно скачиваются", async () => {
    vi.stubEnv("IMAGE_HOSTS", "https://pics.example.ru, https://live.example.org");
    const file = path.join(ctx.dataDir, "ts-catalog.json");
    const base = JSON.parse(readFileSync(file, "utf8")).items[77];
    const items: Record<string, unknown> = {};
    for (let i = 0; i < 12; i++) items[`d${i}`] = { ...base, id: `d${i}`, offer: { ...base.offer, id: `d${i}` }, images: [`https://pics.example.ru/${i}.jpg`] };
    items.z1 = { ...base, id: "z1", offer: { ...base.offer, id: "z1" }, images: ["https://live.example.org/z1.jpg"] };
    writeFileSync(file, JSON.stringify({ items }));
    const f = vi.fn(async (u: string) => { if (u.includes("pics.")) throw new Error("нет связи"); return new Response(JPG); });
    vi.stubGlobal("fetch", f);
    expect(await photos.warmPhotos()).toEqual({ loaded: 1, missing: 12 });
    expect(f.mock.calls.filter(([u]) => u.includes("pics.")).length).toBeLessThanOrEqual(6); // лежащий сервер не мучаем
  });
});
