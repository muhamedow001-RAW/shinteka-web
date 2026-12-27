import "server-only";
import { Fragment, type ReactNode } from "react";
import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import Rich from "@/components/Rich";
import { contacts } from "../contacts";
import { fitDesc, fitTitle, og } from "../seo";
import { orderOf, valueOf } from "./edit";
import { dropUnknown, knownStart, parse, plain, safeHref, type Token } from "./markup";
import { PAGES, type PageId } from "./registry";
import { pageEdit } from "./store";
import type { Field, KeyOf, PageDef, PageEdit, Row, Value, Vars } from "./types";
import { FRESH_TEXT } from "../stock";

/** Подстановка в начале могла оказаться пустой — без лишнего пробела перед следующим словом */
const trimStart = (x: Token[]): Token[] => (x[0]?.t === "text" && x[0].s !== x[0].s.trimStart() ? [{ t: "text", s: x[0].s.trimStart() }, ...x.slice(1)] : x);

/** Тексты одной страницы: исходные из кода + правки владельца. Ключи — «блок.поле» из lib/texts/pages */
export class Texts<K extends string = string, B extends string = string> {
  private vars: Vars;
  constructor(private d: PageDef, private e: PageEdit, vars: Vars) {
    // подстановка описана, но здесь не передана — считаем «нет данных», чтобы фигурные скобки не вышли на сайт
    this.vars = { ...Object.fromEntries(Object.keys(d.vars ?? {}).map((k) => [k, null])), ...vars };
  }

  /** Те же тексты с другими подстановками */
  with(vars: Vars): Texts<K, B> { return new Texts(this.d, this.e, { ...this.vars, ...vars }); }

  private field(key: K): Field {
    const i = key.indexOf(".");
    const f: Field | undefined = this.d.blocks[key.slice(0, i)]?.fields[key.slice(i + 1)];
    if (!f) throw new Error(`Нет текста ${this.d.id}: ${key}`);
    return f;
  }
  raw(key: K): Value { return valueOf(this.field(key), this.e, key); }
  private str(key: K): string {
    const v = this.raw(key);
    if (typeof v !== "string") return "";
    const s = dropUnknown(v, this.vars);
    return s || !v ? s : dropUnknown(this.field(key).def as string, this.vars); // правка держалась на пустой подстановке — лучше исходный текст, чем ничего
  }

  /** Чистый текст: подписи, aria-label, JSON-LD */
  s(key: K): string { return this.plain(this.str(key)); }
  /** Текст со ссылками и жирным */
  r(key: K): ReactNode { return this.rich(this.str(key)); }
  rich(s: string): ReactNode { return <Rich tokens={trimStart(parse(s, this.vars))} />; }
  /** Без предложений, для которых сейчас нет данных */
  known(s: string): string { return dropUnknown(s, this.vars); }
  plain(s: string): string { return plain(s, this.vars).trimStart(); }
  /** Абзацы: пустая строка в тексте начинает новый */
  p(key: K, props: React.HTMLAttributes<HTMLParagraphElement> = {}): ReactNode {
    const s = this.str(key);
    return s ? s.split(/\n{2,}/).map((x, i) => <p key={i} {...props}>{this.rich(x)}</p>) : null;
  }
  /** Все одиночные тексты чистым текстом — для клиентских компонентов */
  all(): Record<K, string> { return Object.fromEntries(Object.entries(this.d.blocks).flatMap(([b, x]) => Object.entries(x.fields).filter(([, f]) => typeof f.def === "string").map(([k]) => [`${b}.${k}`, this.s(`${b}.${k}` as K)]))) as Record<K, string>; }
  href(key: K): string { return safeHref(this.str(key)); }
  list(key: K): string[] { return (this.raw(key) as string[]).map((x) => dropUnknown(x, this.vars)).filter(Boolean); }
  /** Пункты списка <li> */
  li(key: K): ReactNode { return this.list(key).map((x, i) => <li key={i}>{this.rich(x)}</li>); }
  /** Строки; если данных нет уже для первого предложения обязательной ячейки — строки нет: остаток без него потерял бы смысл */
  rows(key: K): Row[] {
    const f = this.field(key);
    const cols = f.cols ?? [], need = cols.filter((c) => !c.optional).map((c) => c.k);
    return (this.raw(key) as Row[]).filter((r) => need.every((k) => knownStart(r[k], this.vars))).map((r) => Object.fromEntries(cols.map(({ k }) => [k, dropUnknown(r[k] ?? "", this.vars)])))
      .filter((r) => cols.every((c) => c.optional || r[c.k]));
  }
  /** Вопросы и ответы без разметки */
  qa(key: K) { return this.rows(key).map((x) => ({ q: this.plain(x.q), a: this.plain(x.a) })); }

  /** Вопросы раскрывающимся списком */
  faq(key: K): ReactNode {
    return this.rows(key).map((x, i) => <details key={i} className="faq"><summary>{this.rich(x.q)}</summary>{x.a.split(/\n{2,}/).map((a, j) => <p key={j}>{this.rich(a)}</p>)}</details>);
  }
  /** Разметка FAQPage для поиска */
  faqLd(key: K): ReactNode {
    const q = this.rows(key);
    return q.length ? <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: q.map((x) => ({ "@type": "Question", name: this.plain(x.q), acceptedAnswer: { "@type": "Answer", text: this.plain(x.a) } })) }} /> : null;
  }

  /** Показывать ли блок */
  on(id: B): boolean { return !this.e.hidden?.includes(id); }
  /** Переставляемые блоки в порядке владельца, без скрытых; среди них — его собственные «Текст с кнопкой» */
  flow(nodes: Partial<Record<B, ReactNode>>, wrap = "section-tight"): ReactNode {
    return orderOf(this.d, this.e).filter((id) => !this.e.hidden?.includes(id)).map((id) => {
      const c = this.e.custom?.find((x) => x.id === id);
      return <Fragment key={id}>{c ? <OwnBlock t={this} c={c} wrap={wrap} /> : nodes[id as B]}</Fragment>;
    });
  }
}

function OwnBlock({ t, c, wrap }: { t: Texts; c: NonNullable<PageEdit["custom"]>[number]; wrap: string }) {
  const href = safeHref(c.href), title = t.known(c.title), text = t.known(c.text), label = t.known(c.label);
  return (
    <section className={wrap}>
      <div className="panel home-text">
        {title && <h2>{t.rich(title)}</h2>}
        {text && text.split(/\n{2,}/).map((p, i) => <p key={i} className="muted">{t.rich(p)}</p>)}
        {href && label && <a className="btn btn-primary" href={href} {...(href.startsWith("https:") ? { rel: "noopener" } : {})}>{t.plain(label)}</a>}
      </div>
    </section>
  );
}

type Def<I extends PageId> = (typeof PAGES)[I];
export type PageTexts<I extends PageId> = Texts<KeyOf<Def<I>>, keyof Def<I>["blocks"] & string>;

export async function pageTexts<I extends PageId>(id: I, vars: Vars = {}): Promise<PageTexts<I>> {
  const [e, c, all] = await Promise.all([pageEdit(id), contacts(), pageEdit("obshee")]);
  const fresh = all.texts["words.fresh"];
  return new Texts(PAGES[id] as PageDef, e, { "телефон": c.phone, "телефон-ссылка": c.phoneHref, "даты выпуска": typeof fresh === "string" && fresh ? fresh : FRESH_TEXT, ...vars });
}

/** Заголовок и описание для поиска + canonical и превью */
export async function pageMeta(id: PageId, path: string, vars: Vars = {}, extra: Metadata = {}): Promise<Metadata> {
  const t = (await pageTexts(id, vars)) as unknown as Texts;
  const desc = t.s("seo.description"), f = (PAGES[id] as PageDef).blocks.seo.fields.description;
  const ready = f.uncut && t.raw("seo.description") === f.def;
  return { title: fitTitle(t.s("seo.title")), description: ready ? desc : fitDesc(t.s("seo.description")), alternates: { canonical: path }, openGraph: og(path), ...extra };
}
