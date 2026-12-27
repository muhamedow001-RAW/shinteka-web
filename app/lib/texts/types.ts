/**
 * Тексты страниц, которые владелец правит в админке «Страницы и тексты» (/admin/teksty/).
 * Исходный текст живёт в коде (lib/texts/pages/*), в data/texts/ хранятся только правки владельца.
 * Здесь — типы и короткие помощники для описания страниц, без доступа к файлам.
 */
export type Row = Record<string, string>;
export type Value = string | string[] | Row[];

/** Столбец строки «вопрос — ответ», «заголовок — текст» */
export interface Col { k: string; name: string; max: number; multi?: boolean; optional?: boolean; href?: boolean; /** ячейку не меняют: по ней сайт находит цену */ fixed?: boolean }

export interface Field {
  /** line — одна строка, text — абзацы, list — пункты списка, rows — строки из нескольких полей */
  kind: "line" | "text" | "list" | "rows";
  name: string;
  def: Value;
  max: number;
  hint?: string;
  /** можно оставить пустым — тогда на сайте этой строки не будет */
  emptyOk?: boolean;
  /** поле — адрес ссылки */
  href?: boolean;
  /** телефон: проверяется номер */
  phone?: boolean;
  /** без ссылок и жирного (подписи кнопок, заголовок для поиска) */
  plain?: boolean;
  /** без подстановок: текст сам подставляется в другие */
  noVars?: boolean;
  cols?: Col[];
  /** исходное описание чуть длиннее 160 знаков — показываем целиком */
  uncut?: boolean;
  /** рекомендуемая длина для поиска: [от, до] */
  seo?: [number, number];
}

export interface TextBlock {
  name: string;
  fields: Record<string, Field>;
  /** пояснение владельцу: что подставляется само, где правится остальное */
  note?: string;
  /** в предпросмотре блока нет — когда он появляется на сайте */
  unseen?: string;
  /** можно скрыть */
  hide?: boolean;
  /** можно переставлять (и скрыть) */
  move?: boolean;
  /** переставить можно, скрыть нельзя */
  keep?: boolean;
}

export interface PageDef {
  id: string;
  name: string;
  group: string;
  /** адрес, где видна правка; null — общие тексты (видны на всех страницах) */
  path: string;
  blocks: Record<string, TextBlock>;
  /** подстановки: {имя} → что это */
  vars?: Record<string, string>;
  note?: string;
  /** владелец может добавить на страницу свои блоки «Текст с кнопкой» */
  custom?: boolean;
  /** тексты без ссылок, жирного и подстановок (статьи) */
  plain?: boolean;
}

export interface CustomBlock { id: string; title: string; text: string; label: string; href: string }

/** Правки одной страницы: только то, что отличается от исходного */
export interface PageEdit {
  texts: Record<string, Value>;
  order?: string[];
  hidden?: string[];
  custom?: CustomBlock[];
}
export const EMPTY_EDIT: PageEdit = { texts: {} };

export interface Change { name: string; was: string; now: string }
export interface HistoryEntry { id: string; at: string; changes: Change[]; before: PageEdit }
export interface PageFile { edit: PageEdit; history: HistoryEntry[] }

type Opt = Partial<Omit<Field, "kind" | "name" | "def">>;
export const line = (name: string, def: string, o: Opt = {}): Field => ({ kind: "line", name, def, max: 200, ...o });
/** подпись кнопки или ссылки: без разметки */
export const label = (name: string, def: string, o: Opt = {}): Field => ({ kind: "line", name, def, max: 80, plain: true, ...o });
export const text = (name: string, def: string, o: Opt = {}): Field => ({ kind: "text", name, def, max: 3000, ...o });
export const list = (name: string, def: string[], o: Opt = {}): Field => ({ kind: "list", name, def, max: 800, ...o });
export const rows = (name: string, cols: Col[], def: Row[], o: Opt = {}): Field => ({ kind: "rows", name, cols, def, max: 1500, ...o });
export const faq = (def: [string, string][], name = "Вопросы и ответы"): Field =>
  rows(name, [{ k: "q", name: "Вопрос", max: 200 }, { k: "a", name: "Ответ", max: 1500, multi: true }], def.map(([q, a]) => ({ q, a })));
/** Пункты «заголовок + текст» */
export const items = (name: string, def: [string, string][], o: Opt = {}): Field =>
  rows(name, [{ k: "title", name: "Заголовок", max: 160 }, { k: "text", name: "Текст", max: 800, multi: true, optional: true }], def.map(([title, t]) => ({ title, text: t })), o);

const SEO_NOTE = "Это видно в Яндексе и Google, а не на самой странице.";
export const seoTitle = (def: string, name = "Заголовок в поиске", hint?: string): Field => ({ kind: "line", name, def, max: 160, plain: true, seo: [30, 70], ...(hint ? { hint } : {}) });
export const seoDesc = (def: string, name = "Описание в поиске", hint?: string): Field => ({ kind: "text", name, def, max: 400, plain: true, seo: [70, 160], ...(hint ? { hint } : {}) });
export const seoBlock = <const F extends Record<string, Field>>(fields: F) => ({ name: "Для поиска: заголовок и описание", note: SEO_NOTE, fields });
export const seo = (title: string, description: string) => seoBlock({ title: seoTitle(title), description: seoDesc(description) });

/** Описание страницы: типы ключей («hero.h1») выводятся из него, опечатка в коде страницы — ошибка сборки */
export const page = <const D extends PageDef>(d: D): D => d;
export type KeyOf<D extends PageDef> = { [B in keyof D["blocks"] & string]: `${B}.${keyof D["blocks"][B]["fields"] & string}` }[keyof D["blocks"] & string];

/** null — данных сейчас нет: предложение с такой подстановкой не показывается */
export type Vars = Record<string, string | number | null>;
/** Подстановки, которые есть на любой странице */
export const GLOBAL_VARS: Record<string, string> = { "телефон": "общий номер телефона", "даты выпуска": "фраза о датах выпуска шин — со страницы «Шапка, подвал и телефоны»" };
