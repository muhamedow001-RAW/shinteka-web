import { describe, expect, it } from "vitest";
import { staleInArticles } from "@/lib/article-prices";
import type { Article, Block } from "@/lib/content";
import { SEED_PRICES, type Prices } from "@/lib/prices";

const art = (h1: string, blocks: Block[]) => ({ slug: "a", title: h1, h1, description: "", blocks }) as unknown as Article;
const changed = (f: (p: Prices) => void) => { const p = structuredClone(SEED_PRICES); f(p); return p; };
const find = (a: Article, f: (p: Prices) => void) => staleInArticles([a], SEED_PRICES, changed(f));
const r16 = (p: Prices) => { p.mount[0].total1[2] = 1000; };

describe("прежние цены в статьях", () => {
  it("прайс не менялся — ничего не показываем", () => {
    expect(find(art("Шиномонтаж R16", [{ type: "p", text: "R16 — 900 ₽ за колесо" }]), () => {})).toEqual([]);
  });
  it("находит цену за колесо и за комплект, с пробелом и без", () => {
    const hits = find(art("Сколько стоит", [{ type: "p", text: "R16 — 900 ₽ за колесо, 3600 ₽ за комплект." }, { type: "tip", text: "Комплект R16: 3\u00a0600 ₽" }]), r16);
    expect(hits.map((h) => [h.was, h.now])).toEqual([["900", "1 000"], ["3 600", "4 000"], ["3 600", "4 000"]]);
  });
  it("та же сумма у другого диаметра — не ошибка", () => {
    expect(find(art("Шиномонтаж", [{ type: "p", text: "Для внедорожника R13 — 900 ₽ за колесо" }]), r16)).toEqual([]);
  });
  it("в таблице диаметр берётся из строки, а не из заголовка статьи", () => {
    const t: Block = { type: "table", caption: "Цены", head: ["Диаметр", "Колесо"], rows: [["R15", "900 ₽"], ["R16", "900 ₽"]] };
    const hits = find(art("Шиномонтаж R16", [t]), r16);
    expect(hits).toHaveLength(1);
    expect(hits[0].text).toContain("R16");
  });
  it("работа из прайса узнаётся по названию; убранная работа тоже видна", () => {
    const a = art("Прокол", [{ type: "ul", items: ["грибок — от 700 ₽", "другая работа — 700 ₽"] }]);
    a.h1 = "Ремонт";
    const up = find(a, (p) => { p.extras.find((x) => x.name === "Установка грибка")!.price = "от 900"; });
    expect(up.map((h) => [h.was, h.now, h.text])).toEqual([["700", "900", "грибок — от 700 ₽"]]);
    expect(find(a, (p) => { p.extras = p.extras.filter((x) => x.name !== "Установка грибка"); })[0].now).toBe("убрано из прайса");
  });
  it("исправили сумму в статье — строка исчезает", () => {
    expect(find(art("Шиномонтаж R16", [{ type: "p", text: "1000 ₽ за колесо, 4000 ₽ за комплект" }]), r16)).toEqual([]);
  });
});
