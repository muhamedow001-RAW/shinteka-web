/** Проверка, сравнение и применение правок страницы. Чистая логика без файлов — её же проверяют тесты. */
import { normPhone } from "../phone";
import { markupError, safeHref } from "./markup";
import { GLOBAL_VARS } from "./types";
import type { Change, CustomBlock, Field, PageDef, PageEdit, Row, Value } from "./types";

export const MAX_ITEMS = 40;
export const MAX_CUSTOM = 10;

const strip = (s: unknown) => (typeof s === "string" ? s : "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\t/g, " ");
/** Неразрывный пробел (\u00a0) сохраняем: он держит «16 000 ₽» на одной строке */
export const cleanLine = (s: unknown) => strip(s).replace(/[ \n]+/g, " ").trim();
export const cleanText = (s: unknown) => strip(s).replace(/ +\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

const canon = (v: Value) => JSON.stringify(v).replace(/\u00a0/g, " ");
export const sameValue = (a: Value, b: Value) => canon(a) === canon(b);

export type FieldEntry = { key: string; block: string; field: Field };
export const fieldsOf = (d: PageDef): FieldEntry[] => Object.entries(d.blocks).flatMap(([b, x]) => Object.entries(x.fields).map(([k, field]) => ({ key: `${b}.${k}`, block: b, field })));

/** Приводит введённое к виду поля; пустые пункты убирает */
function cleanValue(f: Field, raw: unknown): Value {
  if (f.kind === "line") return cleanLine(raw);
  if (f.kind === "text") return cleanText(raw);
  if (!Array.isArray(raw)) return [];
  if (f.kind === "list") return raw.slice(0, MAX_ITEMS).map(cleanLine).filter(Boolean);
  return raw.slice(0, MAX_ITEMS)
    .map((r): Row => Object.fromEntries((f.cols ?? []).map((c) => [c.k, (c.multi ? cleanText : cleanLine)((r as Row | null)?.[c.k])])))
    .filter((r) => Object.values(r).some(Boolean));
}

const isEmpty = (v: Value) => v.length === 0;

const usedVars = (v: Value) => [...JSON.stringify(v).matchAll(/\{([^{}"\\\n]{1,40})\}/g)].map((m) => m[1]);
/**
 * Какие подстановки действуют в блоке: те, что есть в его исходных текстах, и общие. Код страницы передаёт значения
 * по блокам, поэтому чужая подстановка вышла бы на сайт пустым местом. В своих блоках — все подстановки страницы.
 */
export function blockVars(d: PageDef, id: string): Record<string, string> {
  if (d.plain) return {};
  const b = d.blocks[id];
  if (!b) return { ...d.vars, ...GLOBAL_VARS };
  const used = new Set(Object.values(b.fields).flatMap((f) => usedVars(f.def)));
  return { ...Object.fromEntries(Object.entries(d.vars ?? {}).filter(([k]) => used.has(k))), ...GLOBAL_VARS };
}

/** Статью переписывает агент: абзац мог переехать в другой раздел или под новый подзаголовок. Правку находим по самому абзацу */
const part = (key: string) => key.slice(key.indexOf(".") + 1);
export function fitEdit(d: PageDef, e: PageEdit): PageEdit {
  if (!d.plain) return e;
  const at = new Map(fieldsOf(d).map((f) => [part(f.key), f.key]));
  return { ...e, texts: Object.fromEntries(Object.entries(e.texts).map(([k, v]) => [at.get(part(k)) ?? k, v])) };
}
/** Правки, которым на странице больше нет места: исходный текст с тех пор переписали. Храним и показываем владельцу */
export function orphansOf(d: PageDef, e: PageEdit): Record<string, Value> {
  const known = new Set(fieldsOf(d).map((f) => f.key));
  return Object.fromEntries(Object.entries(e.texts).filter(([k]) => !known.has(k)));
}

/** Поля, которых на странице уже нет: пока редактор был открыт, статью переписали. Сохранять нельзя — набранное потерялось бы молча */
export const isStale = (d: PageDef, input: PageEdit, saved: PageEdit) => Object.entries(orphansOf(d, input)).some(([k, v]) => !Object.hasOwn(saved.texts, k) || !sameValue(saved.texts[k], v));
/** Из редактора уходит только то, что отличается от исходного: нетронутые поля не мешают, когда статью переписали */
export const onlyChanged = (d: PageDef, texts: Record<string, Value>) => Object.fromEntries(fieldsOf(d).filter((f) => !sameValue(texts[f.key], f.field.def)).map((f) => [f.key, texts[f.key]]));

function fieldError(d: PageDef, block: string, f: Field, v: Value): string | null {
  const one = (s: string, max: number, o: { plain?: boolean; href?: boolean; phone?: boolean } = {}): string | null => {
    if (s.length > max) return `Слишком длинно: ${s.length} знаков, можно до ${max}`;
    if (o.href) return s && !safeHref(s) ? "Адрес ссылки: страница сайта (/dostavka/) или https://…" : null;
    if (o.phone) return s && !normPhone(s) ? "Проверьте номер: нужен российский, например +7 (900) 000-00-00" : null;
    if (d.plain) return null;
    // подписи без разметки, но подстановки в них работают
    return markupError(o.plain ? s.replace(/[[\]*]/g, "") : s, vars);
  };
  const vars = f.noVars ? {} : blockVars(d, block);
  if (typeof v === "string") return one(v, f.max, f);
  for (const [i, x] of v.entries()) {
    if (typeof x === "string") {
      const e = one(x, f.max, f);
      if (e) return `Пункт ${i + 1}. ${e}`;
    } else for (const c of f.cols ?? []) {
      const s = x[c.k] ?? "";
      const e = !s && !c.optional ? `не заполнено «${c.name}»` : one(s, c.max, { plain: f.plain, href: c.href });
      if (e) return `Строка ${i + 1}: ${e}`;
    }
  }
  return null;
}

const EMPTY: PageEdit = { texts: {} };
export type EditErrors = Record<string, string>;

/**
 * Правки из админки → то, что хранится: без совпадающего с исходным, пустых обязательных полей и чужих ключей.
 * Пустое обязательное поле — не ошибка: остаётся прежний текст (prev — что сохранено сейчас).
 */
export function normalizeEdit(d: PageDef, input: unknown, prev: PageEdit = EMPTY): { edit: PageEdit; errors: EditErrors } {
  const raw = (input && typeof input === "object" ? input : {}) as Partial<Record<keyof PageEdit, unknown>>;
  const src = (raw.texts && typeof raw.texts === "object" ? raw.texts : {}) as Record<string, unknown>;
  const errors: EditErrors = {};
  const edit: PageEdit = { texts: {} };
  for (const { key, block, field } of fieldsOf(d)) {
    if (!Object.hasOwn(src, key)) continue;
    let v = cleanValue(field, src[key]);
    if (isEmpty(v) && !field.emptyOk) v = valueOf(field, prev, key);
    if (sameValue(v, field.def)) continue;
    const e = fieldError(d, block, field, v);
    if (e) errors[key] = e;
    edit.texts[key] = v;
  }
  const custom: CustomBlock[] = [];
  if (d.custom && Array.isArray(raw.custom)) {
    for (const x of raw.custom.slice(0, MAX_CUSTOM) as Partial<CustomBlock>[]) {
      const b: CustomBlock = { id: cleanLine(x?.id), title: cleanLine(x?.title), text: cleanText(x?.text), label: cleanLine(x?.label), href: cleanLine(x?.href) };
      if (!/^t\d{1,9}$/.test(b.id) || custom.some((c) => c.id === b.id)) continue;
      if (!b.title && !b.text && !b.label) continue;
      const e = (b.title.length > 160 && "Заголовок длиннее 160 знаков") || (b.text.length > 3000 && "Текст длиннее 3000 знаков") || (b.label.length > 60 && "Подпись кнопки длиннее 60 знаков")
        || (Boolean(b.label) !== Boolean(b.href) && "Для кнопки нужны и подпись, и адрес") || (b.href && !safeHref(b.href) && "Адрес кнопки: страница сайта (/dostavka/) или https://…") || markupError(b.title, blockVars(d, b.id)) || markupError(b.text, blockVars(d, b.id)) || markupError(b.label.replace(/[[\]*]/g, ""), blockVars(d, b.id));
      if (e) errors[`custom.${b.id}`] = e;
      custom.push(b);
    }
    if (custom.length) edit.custom = custom;
  }
  const known = [...movable(d), ...custom.map((c) => c.id)];
  const order = strings(raw.order).filter((x, i, a) => known.includes(x) && a.indexOf(x) === i);
  const full = [...order, ...known.filter((x) => !order.includes(x))];
  if (order.length && full.join() !== known.join()) edit.order = full;
  const hidden = strings(raw.hidden).filter((x, i, a) => a.indexOf(x) === i && canHide(d, x) && (d.blocks[x] || known.includes(x)));
  if (hidden.length) edit.hidden = hidden.sort();
  return { edit, errors };
}
const strings = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : []);

const movable = (d: PageDef) => Object.keys(d.blocks).filter((b) => d.blocks[b].move);
export const canHide = (d: PageDef, id: string) => Boolean(d.blocks[id] && !d.blocks[id].keep && (d.blocks[id].hide || d.blocks[id].move)) || /^t\d+$/.test(id);

/** Порядок переставляемых блоков; блок, появившийся в коде позже правки, встаёт на своё место */
export function orderOf(d: PageDef, e: PageEdit): string[] {
  const known = [...movable(d), ...(e.custom ?? []).map((c) => c.id)];
  const out = (e.order ?? []).filter((x) => known.includes(x));
  known.forEach((id, i) => {
    if (out.includes(id)) return;
    const prev = known.slice(0, i).reverse().find((x) => out.includes(x));
    out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, id);
  });
  return out;
}

/** Действующее значение поля: правка, если она есть и подходит, иначе исходный текст */
export function valueOf(f: Field, e: PageEdit, key: string): Value {
  const v = Object.hasOwn(e.texts, key) ? e.texts[key] : undefined;
  if (v === undefined) return f.def;
  // вид поля в коде мог смениться после правки — тогда правка не подходит
  const kind = typeof v === "string" ? "s" : typeof v[0] === "string" ? "l" : "r";
  const want = typeof f.def === "string" ? "s" : f.kind === "list" ? "l" : "r";
  if (v.length === 0) return f.emptyOk ? v : f.def;
  return kind === want ? v : f.def;
}

export const show = (v: Value): string => (typeof v === "string" ? v : v.map((x) => (typeof x === "string" ? `• ${x}` : `• ${Object.values(x).filter(Boolean).join(" — ")}`)).join("\n"));

/** «Было → стало» для истории */
export function diffEdits(d: PageDef, a: PageEdit, b: PageEdit): Change[] {
  const out: Change[] = [];
  for (const { key, block, field } of fieldsOf(d)) {
    const was = valueOf(field, a, key), now = valueOf(field, b, key);
    if (!sameValue(was, now)) out.push({ name: `${d.blocks[block].name} → ${field.name}`, was: show(was), now: show(now) });
  }
  const lost = orphansOf(d, a), left = orphansOf(d, b);
  for (const k of Object.keys(lost)) if (!Object.hasOwn(left, k)) out.push({ name: "Правка к прежнему тексту (уже не действовала)", was: show(lost[k]), now: "убрана" });
  const ca = new Map((a.custom ?? []).map((c) => [c.id, c])), cb = new Map((b.custom ?? []).map((c) => [c.id, c]));
  const showC = (c?: CustomBlock) => (c ? [c.title, c.text, c.label && `[${c.label}] ${c.href}`].filter(Boolean).join("\n") : "");
  for (const id of new Set([...ca.keys(), ...cb.keys()])) if (showC(ca.get(id)) !== showC(cb.get(id))) out.push({ name: "Свой блок", was: showC(ca.get(id)) || "блока не было", now: showC(cb.get(id)) || "блок удалён" });
  const nameOf = (id: string) => d.blocks[id]?.name ?? (cb.get(id) ?? ca.get(id))?.title ?? "Свой блок";
  const ha = new Set(a.hidden), hb = new Set(b.hidden);
  for (const id of new Set([...ha, ...hb])) if (ha.has(id) !== hb.has(id)) out.push({ name: nameOf(id), was: ha.has(id) ? "скрыт" : "показан", now: hb.has(id) ? "скрыт" : "показан" });
  const both = (x: string) => !/^t\d/.test(x) || (ca.has(x) && cb.has(x));
  const oa = orderOf(d, a).filter(both), ob = orderOf(d, b).filter(both);
  if (oa.join() !== ob.join()) out.push({ name: "Порядок блоков", was: oa.map(nameOf).join(", "), now: ob.map(nameOf).join(", ") });
  return out;
}
