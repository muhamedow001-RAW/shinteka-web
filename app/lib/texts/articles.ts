import "server-only";
import { getArticle as rawArticle, listPublished as rawPublished, articlePath, SECTIONS, sectionOf, type Article, type Block, type Section } from "../content";
import { valueOf } from "./edit";
import { articleEdits, pageEdit } from "./store";
import { faq, line, list, rows, seoBlock, seoDesc, seoTitle, text, type Field, type PageDef, type PageEdit, type Row, type TextBlock } from "./types";

/**
 * Статьи правятся в том же редакторе, что и страницы. Статьи пишет и обновляет SEO-агент (app/content), поэтому правка
 * владельца хранится отдельно и привязана к исходному абзацу: агент переписал абзац — действует новый текст, остальные правки целы.
 */
const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

interface Slot { key: string; field: Field; apply: (b: Block, v: string | string[] | Row[]) => Block }

/** Поля одного блока статьи */
function slotsOf(b: Block): Slot[] {
  const one = (kind: string, src: unknown, field: Field, apply: Slot["apply"]): Slot => ({ key: `${kind}_${hash(JSON.stringify(src))}`, field, apply });
  switch (b.type) {
    case "h2": return [one("h", b.text, line("Подзаголовок", b.text), (x, v) => ({ ...x, text: v }) as Block)];
    case "p": return [one("p", b.text, text("Абзац", b.text), (x, v) => ({ ...x, text: v }) as Block)];
    case "tip": return [one("t", b.text, text("Совет мастера", b.text), (x, v) => ({ ...x, text: v }) as Block)];
    case "ul": case "ol": return [one(b.type, b.items, list(b.type === "ul" ? "Список" : "Шаги", b.items), (x, v) => ({ ...x, items: v }) as Block)];
    case "faq": return [one("q", b.items, faq(b.items.map((x) => [x.q, x.a])), (x, v) => ({ ...x, items: v }) as Block)];
    case "table": {
      const cols = b.head.map((h, i) => ({ k: `c${i}`, name: h || `Столбец ${i + 1}`, max: 300, optional: true }));
      const toRow = (r: string[]): Row => Object.fromEntries(cols.map((c, i) => [c.k, r[i] ?? ""]));
      return [
        ...(b.caption ? [one("c", b.caption, line("Подпись таблицы", b.caption), (x, v) => ({ ...x, caption: v }) as Block)] : []),
        one("r", b.rows, rows("Таблица", cols, b.rows.map(toRow)), (x, v) => ({ ...x, rows: (v as Row[]).map((r) => cols.map((c) => r[c.k] ?? "")) }) as Block),
      ];
    }
    default: return [];
  }
}

/** Обходит статью один раз и одинаково для редактора и для сайта: блок редактора = раздел статьи от подзаголовка до подзаголовка */
function walk(a: Article) {
  const blocks: Record<string, TextBlock> = {};
  const places: { i: number; key: string; slot: Slot }[] = [];
  const free = (o: object, k: string) => { let id = k; for (let n = 2; Object.hasOwn(o, id); n++) id = `${k}_${n}`; return id; };
  let cur = "body";
  a.blocks.forEach((b, i) => {
    if (b.type === "h2") cur = free(blocks, `s_${hash(b.text)}`);
    for (const slot of slotsOf(b)) {
      blocks[cur] ??= { name: b.type === "h2" ? b.text : "Начало статьи", fields: {} };
      const f = free(blocks[cur].fields, slot.key);
      blocks[cur].fields[f] = slot.field;
      places.push({ i, key: `${cur}.${f}`, slot });
    }
  });
  return { blocks, places };
}

const HEAD = (a: Article) => ({
  seo: seoBlock({ title: seoTitle(a.title), description: seoDesc(a.description) }),
  top: { name: "Заголовок и короткий ответ", fields: { h1: line("Главный заголовок", a.h1), ...(a.answer ? { answer: text("Короткий ответ", a.answer, { max: 600 }) } : {}) } as Record<string, Field> },
});

export function articleDef(a: Article): PageDef {
  return {
    id: `stati/${a.slug}`, name: a.h1, group: SECTIONS[sectionOf(a)].name, path: articlePath(a), plain: true,
    note: "Факты в статье проверены по источникам. Меняя цифры, сроки и ссылки на законы, сверяйтесь с источниками внизу статьи. Ссылки и жирный текст внутри статей не работают.",
    blocks: { ...HEAD(a), ...walk(a).blocks },
  };
}

export function applyEdit(a: Article, e: PageEdit): Article {
  if (!Object.keys(e.texts).length) return a;
  const head = HEAD(a);
  const s = (f: Field, key: string) => valueOf(f, e, key) as string;
  const blocks = [...a.blocks];
  for (const { i, key, slot } of walk(a).places) if (Object.hasOwn(e.texts, key)) blocks[i] = slot.apply(blocks[i], valueOf(slot.field, e, key));
  return {
    ...a, blocks,
    title: s(head.seo.fields.title, "seo.title"), description: s(head.seo.fields.description, "seo.description"), h1: s(head.top.fields.h1, "top.h1"),
    ...(a.answer ? { answer: s(head.top.fields.answer, "top.answer") } : {}),
  };
}

/** Опубликованные статьи с правками владельца — для страниц, лент и постов. Агент и админка «Статьи» читают исходные (lib/content.ts) */
export async function listPublished(section?: Section): Promise<Article[]> {
  const [all, edits] = await Promise.all([rawPublished(section), articleEdits()]);
  return edits.size ? all.map((a) => { const e = edits.get(a.slug); return e ? applyEdit(a, e) : a; }) : all;
}
export async function getArticle(slug: string): Promise<Article | undefined> {
  const a = await rawArticle(slug);
  return a && applyEdit(a, await pageEdit(`stati/${a.slug}`));
}
