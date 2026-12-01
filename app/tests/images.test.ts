import { describe, expect, it } from "vitest";
import { firstImage } from "@/lib/sync/map";

describe("фото из фида Tires Sync", () => {
  it("берём первое https-фото", () => {
    expect(firstImage(["http://x.ru/a.jpg", "https://ts.example/img/a.jpg", "https://ts.example/b.jpg"])).toBe("https://ts.example/img/a.jpg");
  });
  it("пусто и опасное — нет фото", () => {
    expect(firstImage(undefined)).toBeUndefined();
    expect(firstImage([])).toBeUndefined();
    expect(firstImage(["javascript:alert(1)", "https://a.ru/x\" onerror=1"])).toBeUndefined();
  });
});
