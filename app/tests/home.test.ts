import { describe, expect, it } from "vitest";
import { homeToEdit } from "@/lib/home";

const base = [
  { id: "hero", type: "hero", visible: true, title: "", text: "" }, { id: "categories", type: "categories", visible: true, title: "", text: "" }, { id: "usp", type: "usp", visible: true, title: "", text: "" },
  { id: "hits", type: "hits", visible: true, title: "", text: "" }, { id: "sizes", type: "sizes", visible: true, title: "", text: "" }, { id: "brands", type: "brands", visible: true, title: "", text: "" },
  { id: "mount", type: "mount", visible: true, title: "", text: "" }, { id: "advice", type: "advice", visible: true, title: "", text: "" },
];

describe("главная: прежние настройки data/home.json остаются в силе", () => {
  it("без правок владельца — исходные тексты", () => {
    expect(homeToEdit(base)).toEqual({ texts: {} });
    expect(homeToEdit("мусор")).toEqual({ texts: {} });
  });
  it("порядок, скрытые блоки и тексты переходят", () => {
    const old = base.map((b) => ({ ...b, ...(b.id === "hits" ? { title: "Наши шины" } : {}), ...(b.id === "usp" ? { visible: false } : {}) }));
    const e = homeToEdit([old[1], old[0], ...old.slice(2)]);
    expect(e.order?.slice(0, 2)).toEqual(["categories", "hero"]);
    expect(e.hidden).toEqual(["usp"]);
    expect(e.texts).toEqual({ "hits.h2_neutral": "Наши шины", "hits.h2_winter": "Наши шины", "hits.h2_summer": "Наши шины" });
  });
  it("старые зимние тексты по умолчанию — не правка владельца", () => {
    expect(homeToEdit(base.map((b) => (b.id === "hits" ? { ...b, title: "Зимние шины в наличии" } : b))).texts).toEqual({});
  });
  it("свой блок «Текст с кнопкой» остаётся на месте", () => {
    const e = homeToEdit([base[0], { id: "t1", type: "text", visible: true, title: "Акция", text: "Текст", link: { label: "Точки", href: "/tochki/" } }, ...base.slice(1)]);
    expect(e.custom).toEqual([{ id: "t1", title: "Акция", text: "Текст", label: "Точки", href: "/tochki/" }]);
    expect(e.order?.[1]).toBe("t1");
  });
});
