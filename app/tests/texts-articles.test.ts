import { describe, expect, it } from "vitest";
import { listPublished, type Article } from "@/lib/content";
import { applyEdit, articleDef } from "@/lib/texts/articles";
import { fieldsOf, fitEdit, isStale, normalizeEdit, onlyChanged, orphansOf } from "@/lib/texts/edit";

const A = {
  slug: "proba", section: "blog", title: "Заголовок", description: "Описание", h1: "Главный", answer: "Коротко", keywords: [], relatedLinks: [], status: "published", checks: [], author: "agent", createdAt: "", publishedAt: "", reviewNote: "",
  blocks: [
    { type: "p", text: "Первый" }, { type: "h2", text: "Раздел" }, { type: "p", text: "Одинаковый" }, { type: "p", text: "Одинаковый" }, { type: "ul", items: ["а", "б"] },
    { type: "table", caption: "Подпись", head: ["Р", ""], rows: [["R15", "1"], ["R16", ""]] }, { type: "faq", items: [{ q: "В?", a: "О" }] },
  ],
} as Article;
const key = (name: string, n = 0) => fieldsOf(articleDef(A)).filter((f) => f.field.name === name)[n].key;

describe("правка статьи", () => {
  it("без правок статья та же", () => expect(applyEdit(A, { texts: {} })).toBe(A));
  it("абзац, список, таблица, вопросы, заголовок; одинаковые абзацы не путаются", () => {
    const { edit, errors } = normalizeEdit(articleDef(A), { texts: { [key("Главный заголовок")]: "Новый", [key("Абзац", 2)]: "Второй {не подстановка}", [key("Список")]: ["в"], [key("Таблица")]: [{ c0: "R17", c1: "3" }], [key("Вопросы и ответы")]: [{ q: "К?", a: "Т" }] } });
    expect(errors).toEqual({});
    const b = applyEdit(A, edit);
    expect(b.h1).toBe("Новый");
    expect(b.blocks[2]).toEqual({ type: "p", text: "Одинаковый" });
    expect(b.blocks[3]).toEqual({ type: "p", text: "Второй {не подстановка}" });
    expect(b.blocks[4]).toEqual({ type: "ul", items: ["в"] });
    expect(b.blocks[5]).toEqual({ type: "table", caption: "Подпись", head: ["Р", ""], rows: [["R17", "3"]] });
    expect(b.blocks[6]).toEqual({ type: "faq", items: [{ q: "К?", a: "Т" }] });
    expect(A.h1).toBe("Главный");
  });
  it("агент переписал абзац — действует новый текст, остальные правки целы", () => {
    const { edit } = normalizeEdit(articleDef(A), { texts: { [key("Главный заголовок")]: "Новый", [key("Абзац")]: "Мой" } });
    const next = { ...A, blocks: [{ type: "p", text: "Агент переписал" }, ...A.blocks.slice(1)] } as Article;
    expect(applyEdit(next, edit).blocks[0]).toEqual({ type: "p", text: "Агент переписал" });
    expect(applyEdit(next, edit).h1).toBe("Новый");
  });
  it("агент сменил подзаголовок — правки раздела действуют; сменил заголовок и ответ — правки к старым не перекрывают новые и не теряются", () => {
    const { edit } = normalizeEdit(articleDef(A), { texts: { [key("Главный заголовок")]: "Мой", [key("Короткий ответ")]: "Мой ответ", [key("Список")]: ["в"] } });
    const next = { ...A, h1: "Агент", answer: "Ответ агента", blocks: A.blocks.map((b) => (b.type === "h2" ? { ...b, text: "Другой раздел" } : b)) } as Article;
    const b = applyEdit(next, edit);
    expect(b.blocks[4]).toEqual({ type: "ul", items: ["в"] });
    expect([b.h1, b.answer]).toEqual(["Агент", "Ответ агента"]);
    const d = articleDef(next);
    expect(Object.values(orphansOf(d, fitEdit(d, edit)))).toEqual(["Мой", "Мой ответ"]);
  });
  it("статью обновили при открытом редакторе: сменился подзаголовок — набранное находит своё место, сменился абзац — сохранять нельзя", () => {
    const typed = { texts: onlyChanged(articleDef(A), { ...Object.fromEntries(fieldsOf(articleDef(A)).map(({ key: k, field }) => [k, field.def])), [key("Список")]: ["в"] }) };
    const h2 = articleDef({ ...A, blocks: A.blocks.map((b) => (b.type === "h2" ? { ...b, text: "Новый раздел" } : b)) } as Article);
    expect(isStale(h2, fitEdit(h2, typed), { texts: {} })).toBe(false);
    const p = articleDef({ ...A, blocks: A.blocks.map((b) => (b.type === "ul" ? { ...b, items: ["новый"] } : b)) } as Article);
    expect(isStale(p, fitEdit(p, typed), { texts: {} })).toBe(true);
    expect(isStale(p, fitEdit(p, typed), typed)).toBe(false); // это прежняя сохранённая правка, её никто не трогал
  });
  it("все опубликованные статьи открываются в редакторе и не меняются сами", async () => {
    const all = await listPublished();
    expect(all.length).toBeGreaterThan(50);
    for (const a of all) {
      const d = articleDef(a);
      expect(normalizeEdit(d, { texts: Object.fromEntries(fieldsOf(d).map(({ key: k, field }) => [k, field.def])) }).edit, a.slug).toEqual({ texts: {} });
      const texts = Object.fromEntries(fieldsOf(d).filter(({ field }) => typeof field.def === "string").map(({ key: k, field }) => [k, `${field.def}.`]));
      expect(normalizeEdit(d, { texts }).errors, a.slug).toEqual({});
    }
  });
});
