import { describe, expect, it } from "vitest";
import { SEED_HOME, normalizeHome } from "@/lib/home";

describe("блоки главной", () => {
  it("сид проходит проверку без изменений", () => {
    expect(normalizeHome(SEED_HOME)).toEqual(SEED_HOME);
  });

  it("порядок и видимость сохраняются", () => {
    const rev = [...SEED_HOME].reverse().map((b, i) => ({ ...b, visible: i % 2 === 0 }));
    const out = normalizeHome(rev)!;
    expect(out.map((b) => b.id)).toEqual(rev.map((b) => b.id));
    expect(out.map((b) => b.visible)).toEqual(rev.map((b) => b.visible));
  });

  it("потерянный встроенный блок возвращается скрытым", () => {
    const out = normalizeHome(SEED_HOME.filter((b) => b.id !== "mount"))!;
    const m = out.find((b) => b.id === "mount")!;
    expect(m.visible).toBe(false);
    expect(out.at(-1)!.id).toBe("mount");
  });

  it("мусор и чужие типы — отказ", () => {
    expect(normalizeHome("x")).toBeNull();
    expect(normalizeHome([{ id: "a", type: "script" }])).toBeNull();
    expect(normalizeHome(new Array(41).fill(SEED_HOME[0]))).toBeNull();
  });

  it("текстовый блок: опасная ссылка отбрасывается, длинный текст обрезается, дубли id убираются", () => {
    const out = normalizeHome([
      ...SEED_HOME,
      { id: "t1", type: "text", visible: true, title: "Акция", text: "a".repeat(5000), link: { label: "Жми", href: "javascript:alert(1)" } },
      { id: "t1", type: "text", visible: true, title: "Дубль", text: "" },
      { id: "t2", type: "text", visible: true, title: "Ок", text: "", link: { label: "Точки", href: "/tochki/" } },
    ])!;
    const t1 = out.find((b) => b.id === "t1")!;
    expect(t1.link).toBeUndefined();
    expect(t1.text.length).toBe(1200);
    expect(out.filter((b) => b.id === "t1")).toHaveLength(1);
    expect(out.find((b) => b.id === "t2")!.link).toEqual({ label: "Точки", href: "/tochki/" });
  });

  it("встроенный блок не размножается и не получает чужих полей", () => {
    const out = normalizeHome([...SEED_HOME, { ...SEED_HOME[0], title: "Второй герой" }, { id: "x", type: "categories", visible: true, title: "Лишнее", text: "Лишнее" }])!;
    expect(out.filter((b) => b.type === "hero")).toHaveLength(1);
    expect(out.find((b) => b.type === "categories")!.title).toBe("");
  });

  it("преимущества: пустые пункты убираются, не больше 8", () => {
    const usp = { ...SEED_HOME.find((b) => b.type === "usp")!, items: [{ title: "", text: "x" }, ...Array.from({ length: 10 }, (_, i) => ({ title: `П${i}`, text: "" }))] };
    const out = normalizeHome(SEED_HOME.map((b) => (b.type === "usp" ? usp : b)))!;
    expect(out.find((b) => b.type === "usp")!.items).toHaveLength(7);
  });
});
