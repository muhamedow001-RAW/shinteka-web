import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { blockVars, diffEdits, fieldsOf, normalizeEdit, orderOf, valueOf } from "@/lib/texts/edit";
import { dropUnknown, knownStart, markupError, parse, plain, safeHref } from "@/lib/texts/markup";
import { PAGES } from "@/lib/texts/registry";
import { EMPTY_EDIT, label, line, list, page, faq, text, type PageDef, type PageEdit } from "@/lib/texts/types";
import { freshStore } from "./helpers";

const D = page({
  id: "proba", name: "Проба", group: "Г", path: "/proba/", custom: true, vars: { "цена": "цена" },
  blocks: {
    top: { name: "Верх", fields: { h1: line("Заголовок", "Привет"), note: line("Сноска", "Сноска", { emptyOk: true }), btn: label("Кнопка", "Жми"), tel: line("Телефон", "+7 (900) 000-00-00", { phone: true }) } },
    a: { name: "А", move: true, fields: { p: text("Текст", "Один за {цена}") } },
    b: { name: "Б", move: true, fields: { l: list("Список", ["раз", "два"]) } },
    c: { name: "В", hide: true, fields: { q: faq([["В?", "О"]]) } },
  },
}) as PageDef;

describe("разметка текста", () => {
  it("ссылка, жирный, подстановка; HTML остаётся просто текстом", () => {
    expect(parse("Цена {цена}, **[тут](/ceny/)**", { "цена": 5 })).toEqual([{ t: "text", s: "Цена 5, " }, { t: "b", c: [{ t: "a", href: "/ceny/", c: [{ t: "text", s: "тут" }] }] }]);
    expect(parse("<script>alert(1)</script>")).toEqual([{ t: "text", s: "<script>alert(1)</script>" }]);
    expect(plain("**Да**, [вот](/a/)")).toBe("Да, вот");
  });
  it("опасные адреса не становятся ссылками", () => {
    for (const h of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,x", "//chuzhoy.ru", "/\\chuzhoy.ru", "http://x.ru", "https://", "vbscript:x"]) expect(safeHref(h), h).toBe("");
    expect(parse("[жми](javascript:alert)")).toEqual([{ t: "text", s: "жми" }]);
    for (const h of ["/dostavka/", "#zayavka", "https://ya.ru/x?y=1", "tel:+79990000000", "mailto:a@b.ru"]) expect(safeHref(h), h).toBe(h);
  });
  it("значение подстановки не разбирается как разметка", () => {
    expect(parse("{x}", { x: "[a](/b/)" })).toEqual([{ t: "text", s: "[a](/b/)" }]);
  });
  it("нет данных — предложение пропускается", () => {
    expect(dropUnknown("Есть. Стоит {x}. Да.", { x: null })).toBe("Есть. Да.");
    expect(knownStart("Стоит {x}. Да.", { x: null })).toBe(false);
    expect(knownStart("Да. Стоит {x}.", { x: null })).toBe(true);
  });
  it("ошибки — словами", () => {
    expect(markupError("[а](javascript:1)")).toMatch(/не подходит/);
    expect(markupError("{нет такой}")).toMatch(/здесь не работает/);
    expect(markupError("**а")).toMatch(/звёздочки/);
    expect(markupError("**а** [б](/в/) {телефон}", { "телефон": "" })).toBeNull();
  });
});

describe("правка страницы", () => {
  it("подстановка работает только в том блоке, где есть её значение, и во всех — общие", () => {
    expect(Object.keys(blockVars(D, "a"))).toEqual(["цена", "телефон", "даты выпуска"]);
    expect(normalizeEdit(D, { texts: { "a.p": "За {цена}", "top.h1": "За {цена}", "top.btn": "{телефон}" } }).errors).toEqual({ "top.h1": expect.stringMatching(/здесь не работает/) });
  });
  it("очистили обязательное поле — остаётся то, что сохранено сейчас", () => {
    expect(normalizeEdit(D, { texts: { "top.h1": "", "top.note": "" } }, { texts: { "top.h1": "Второй" } }).edit.texts).toEqual({ "top.h1": "Второй", "top.note": "" });
  });
  it("хранится только отличие; пустое обязательное поле — исходный текст", () => {
    const { edit, errors } = normalizeEdit(D, { texts: { "top.h1": "  ", "top.note": "", "top.btn": "Жми", "a.p": "Два\r\n\r\n\r\nТри", "чужой.ключ": "x", __proto__: "x" }, order: ["a", "b"], hidden: [] });
    expect(errors).toEqual({});
    expect(edit).toEqual({ texts: { "top.note": "", "a.p": "Два\n\nТри" } });
    expect(valueOf(D.blocks.top.fields.h1, edit, "top.h1")).toBe("Привет");
    expect(valueOf(D.blocks.top.fields.note, edit, "top.note")).toBe("");
  });
  it("списки: пустые пункты убираются, весь пустой список — исходный; незаполненный ответ — ошибка", () => {
    expect(normalizeEdit(D, { texts: { "b.l": ["", " три "] } }).edit.texts["b.l"]).toEqual(["три"]);
    expect(normalizeEdit(D, { texts: { "b.l": ["", ""] } }).edit.texts).toEqual({});
    expect(normalizeEdit(D, { texts: { "c.q": [{ q: "Вопрос?", a: "" }] } }).errors["c.q"]).toMatch(/не заполнено «Ответ»/);
  });
  it("мусор вместо данных не ломает", () => {
    for (const x of [null, 5, "x", [], { texts: 5, order: "x", hidden: {}, custom: "x" }, { texts: { "b.l": "строка", "c.q": [null, 5], "top.h1": { a: 1 } } }]) expect(normalizeEdit(D, x).edit).toEqual({ texts: {} });
    expect(valueOf(D.blocks.b.fields.l, { texts: { "b.l": "строка" } }, "b.l")).toEqual(["раз", "два"]);
  });
  it("проверки: длина, телефон", () => {
    const { errors } = normalizeEdit(D, { texts: { "top.h1": "а".repeat(500), "top.tel": "123" } });
    expect(errors["top.h1"]).toMatch(/Слишком длинно/);
    expect(errors["top.tel"]).toMatch(/номер/);
  });
  it("порядок и скрытие: только разрешённые блоки; новый блок из кода встаёт на место", () => {
    const { edit } = normalizeEdit(D, { order: ["b", "a", "top", "b"], hidden: ["top", "c", "a"] });
    expect(edit).toEqual({ texts: {}, order: ["b", "a"], hidden: ["a", "c"] });
    expect(orderOf(D, { texts: {}, order: ["b"] })).toEqual(["a", "b"]);
  });
  it("свои блоки: кнопка только с подписью и нормальным адресом", () => {
    const c = { id: "t1", title: "Акция", text: "Текст", label: "Жми", href: "javascript:x" };
    expect(normalizeEdit(D, { custom: [c] }).errors["custom.t1"]).toMatch(/Адрес кнопки/);
    expect(normalizeEdit(D, { custom: [{ ...c, href: "/a/" }, { ...c, id: "../x" }] }).edit.custom).toEqual([{ ...c, href: "/a/" }]);
  });
  it("«было → стало»", () => {
    const next: PageEdit = { texts: { "top.h1": "Здравствуйте" }, hidden: ["c"], order: ["b", "a"] };
    expect(diffEdits(D, EMPTY_EDIT, next)).toEqual([
      { name: "Верх → Заголовок", was: "Привет", now: "Здравствуйте" }, { name: "В", was: "показан", now: "скрыт" }, { name: "Порядок блоков", was: "А, Б", now: "Б, А" },
    ]);
    expect(diffEdits(D, next, next)).toEqual([]);
  });
});

describe("реестр страниц", () => {
  const all = Object.entries(PAGES) as [string, PageDef][];
  it("исходные тексты сами проходят проверки редактора", () => {
    for (const [id, d] of all) {
      expect(d.id).toBe(id);
      // каждый текст чуть меняем, чтобы проверка его увидела; пробел не считается правкой
      const texts = Object.fromEntries(fieldsOf(d).map(({ key, field: f }) => [key, typeof f.def !== "string" ? [...f.def].reverse() : f.phone || f.href ? f.def : `${f.def}.`]));
      expect(normalizeEdit(d, { texts }).errors, id).toEqual({});
    }
  });
  it("исходный текст, отправленный без изменений, — не правка", () => {
    for (const [id, d] of all) expect(normalizeEdit(d, { texts: Object.fromEntries(fieldsOf(d).map(({ key, field }) => [key, field.def])), order: orderOf(d, EMPTY_EDIT) }).edit, id).toEqual({ texts: {} });
  });
});

describe("хранение", () => {
  let ctx: Awaited<ReturnType<typeof freshStore>>;
  let S: typeof import("@/lib/texts/store");
  const file = () => path.join(ctx.dataDir, "texts", "proba.json");
  beforeEach(async () => { ctx = await freshStore(); S = await import("@/lib/texts/store"); });
  afterEach(() => { vi.restoreAllMocks(); ctx.cleanup(); });

  it("сохранение, история, возврат, конфликт вкладок", async () => {
    const e: PageEdit = { texts: { "top.h1": "Новый" } };
    const r = await S.savePageEdit(D, e, "0");
    if (r.status !== "saved") throw new Error(r.status);
    expect(await S.pageEdit("proba")).toEqual(e);
    expect(await S.savePageEdit(D, { texts: { "top.h1": "Чужой" } }, "0")).toEqual({ status: "conflict" });
    expect(await S.savePageEdit(D, e, r.rev)).toEqual({ status: "same", rev: r.rev });
    const f = await S.readPageFile("proba");
    expect(f.history[0].changes).toEqual([{ name: "Верх → Заголовок", was: "Привет", now: "Новый" }]);
    expect((await S.savePageEdit(D, f.history[0].before, r.rev)).status).toBe("saved");
    expect(await S.pageEdit("proba")).toEqual({ texts: {} });
    expect((await S.readPageFile("proba")).history).toHaveLength(2);
    expect(await S.editedPages()).toEqual({});
  });
  it("одновременные сохранения: проходит одно", async () => {
    const rs = await Promise.all(["а", "б", "в"].map((x) => S.savePageEdit(D, { texts: { "top.h1": x } }, "0")));
    expect(rs.map((r) => r.status).sort()).toEqual(["conflict", "conflict", "saved"]);
  });
  it("битый файл: сайт показывает исходный текст, правки начинаются заново, файл откладывается рядом", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mkdirSync(path.dirname(file()), { recursive: true });
    writeFileSync(file(), "{битый");
    expect(await S.pageEdit("proba")).toEqual({ texts: {} });
    expect(await S.savePageEdit(D, { texts: { "top.h1": "x" } }, "0")).toEqual({ status: "conflict" });
    expect(readFileSync(file(), "utf8")).toBe("{битый");
    const f = await S.openPageFile("proba");
    expect((await S.savePageEdit(D, { texts: { "top.h1": "x" } }, S.revOf(f))).status).toBe("saved");
    const kept = readdirSync(path.dirname(file())).find((n) => n.includes(".broken-"))!;
    expect(readFileSync(path.join(path.dirname(file()), kept), "utf8")).toBe("{битый");
  });
  it("чужие пути в имени страницы — отказ", async () => {
    for (const id of ["../orders", "stati/../../orders", "a/b", "", "stati/"]) await expect(S.readPageFile(id)).rejects.toThrow();
  });
  it("черновик виден только своей странице", () => {
    const t = S.putDraft("proba", { texts: { "top.h1": "Ч" } });
    expect(S.getDraft(t, "proba")).toEqual({ texts: { "top.h1": "Ч" } });
    expect(S.getDraft(t, "drugaya")).toBeNull();
    expect(S.putDraft("proba", EMPTY_EDIT, t)).toBe(t);
    expect(S.putDraft("drugaya", EMPTY_EDIT, t)).not.toBe(t);
  });
});
