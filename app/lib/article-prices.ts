import type { Article } from "./content";
import { wheelAssemble, type MountKind, type Prices } from "./prices";

/**
 * Цены в статьях записаны текстом и сами за прайсом не меняются. Здесь — поиск мест, где после правки прайса
 * осталась прежняя сумма: сравниваем прайс, по которому статьи проверены (основа), с нынешним.
 * Сами статьи не правим: сумму в предложении меняет человек («Страницы и тексты»), мы показываем, где.
 */
export interface PriceChange {
  label: string;
  /** прежние суммы → нынешние (за колесо и за комплект) */
  pairs: [number, string][];
  /** диаметры колонки: [16], [13, 14]; пусто — цена от диаметра не зависит */
  diam: number[];
  /** слова, без которых сумма относится к другой услуге */
  words?: RegExp;
}
export interface StaleHit { slug: string; name: string; was: string; now: string; label: string; text: string }

const rub = (n: number) => n.toLocaleString("ru-RU").replace(/\s/g, " ");
/** «R13–14» → 13, 14; «R23+» → 23 и больше; «R15–R16» → 15, 16 */
const diams = (col: string): number[] => {
  const m = col.match(/(\d{2})(?:\s*[–-]\s*R?(\d{2}))?(\+)?/);
  if (!m) return [];
  const a = Number(m[1]), b = m[3] ? 30 : Number(m[2] ?? m[1]);
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
};
const OP_WORDS: Record<string, RegExp> = { wheel: /сня/i, demount: /демонтаж/i, mount: /монтаж/i, balance: /баланс/i, wash: /мойк|мыть|помы/i };
const LIGHT = /л[её]гкогруз|кат\.?\s*[cс]|R\d\d\s*[cс](?![а-яa-z])/i;
/** Общие слова названий работ: по ним услугу не узнать */
const COMMON = /^(устан|сняти|замен|колес|диска|диско|шины|шинам|полно|шином|легко|чистк|зачис|нанес|демон|монта|повер|цент|отвер|обраб|компл|крепе)/i;
const stems = (name: string) => {
  const w = (name.toLowerCase().match(/[а-яё]{4,}/g) ?? []).filter((x) => !COMMON.test(x)).map((x) => x.slice(0, Math.min(4, x.length - 1)));
  return w.length ? new RegExp(w.join("|"), "i") : undefined;
};
const nums = (s: string) => (s.match(/\d[\d\s]*/g) ?? []).map((x) => Number(x.replace(/\s/g, ""))).filter((n) => n > 0);

export function priceChanges(was: Prices, now: Prices): PriceChange[] {
  const out: PriceChange[] = [];
  const add = (label: string, a: number | undefined, b: number | undefined, diam: number[], words?: RegExp, set = true) => {
    if (!a || !b || a === b) return;
    out.push({ label, pairs: set ? [[a, rub(b)], [a * 4, rub(b * 4)]] : [[a, rub(b)]], diam, words });
  };
  for (const t of was.mount) {
    const n = now.mount.find((x) => x.kind === t.kind);
    if (!n) continue;
    const kind: MountKind = t.kind, who = kind === "car" ? "легковой" : "низкий профиль, RunFlat, внедорожник";
    t.cols.forEach((c, i) => {
      const d = diams(c), light = d.length ? undefined : LIGHT;
      add(`Шиномонтаж ${c}, ${who}`, t.total1[i], n.total1[i], d, light);
      t.rows.forEach((r) => add(`${r.name} ${c}, ${who}`, r.cells[i], n.rows.find((x) => x.id === r.id)?.cells[i], d, light ?? OP_WORDS[r.id]));
      if (d.length) add(`Сборка колеса ${c}, ${who}`, wheelAssemble(was, kind, d[0]), wheelAssemble(now, kind, d[0]), d, /сбор|перебортов|без снятия/i);
    });
  }
  const from = (x: Prices, i: number) => x.rimsCast.from[i];
  was.rimsCast.cols.forEach((c, i) => add(`Правка литого диска ${c}`, from(was, i), from(now, i), diams(c), /прав|ремонт|выпрям/i));
  add("Правка штампованного диска", was.rimsSteelFrom, now.rimsSteelFrom, [], /штамп|стальн/i);
  was.storage.cols.forEach((c, i) => {
    add(`Хранение без дисков ${c}`, was.storage.noRims[i], now.storage.noRims[i], diams(c), /хранен/i, false);
    add(`Хранение с дисками ${c}`, was.storage.withRims[i], now.storage.withRims[i], diams(c), /хранен/i, false);
  });
  for (const e of was.extras) {
    const n = now.extras.find((x) => x.name === e.name);
    if (n?.price === e.price) continue;
    const old = nums(e.price), cur = n ? nums(n.price) : [];
    const pairs = old.flatMap((v, i): [number, string][] => (cur[i] === v ? [] : [[v, n ? rub(cur[i] ?? 0) : "убрано из прайса"]]));
    if (pairs.length) out.push({ label: e.name, pairs, diam: [], words: stems(e.name) });
  }
  return out;
}

/** Кусок статьи: text — что показать, about — по каким словам понять, о какой услуге и диаметре речь */
interface Part { text: string; about: string[]; shown?: string }

function parts(a: Article): Part[] {
  const out: Part[] = [];
  const top = a.h1;
  const add = (text: string, ...about: string[]) => out.push({ text, about: [text, ...about, top] });
  for (const s of [a.title, a.description, a.answer]) if (s) add(s);
  let h2 = "";
  for (const b of a.blocks) {
    if (b.type === "h2") { h2 = b.text; add(b.text); }
    else if (b.type === "p" || b.type === "tip") add(b.text, h2);
    else if (b.type === "ul" || b.type === "ol") b.items.forEach((x) => add(x, h2));
    else if (b.type === "faq") b.items.forEach((x) => add(`${x.q} ${x.a}`));
    else if (b.type === "table") b.rows.forEach((r) => r.forEach((c, i) => i && out.push({ text: c, about: [`${r[0]} ${b.head[i] ?? ""}`, b.caption, h2, top], shown: `Таблица «${b.caption}»: ${r[0]} — ${c}` })));
  }
  return out;
}

const RADIUS = /(?:R|радиус[а-я]*\s)\s?(\d{2})(?:\s*[–-]\s*R?(\d{2}))?/gi;
const radii = (s: string) => [...s.matchAll(RADIUS)].flatMap((m) => { const a = Number(m[1]), b = Number(m[2] ?? m[1]); return b >= a ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a, b]; });
/** Суммы в рублях: «3 600 ₽», «от 1000 рублей», первая из «700–900 ₽» */
const MONEY = /(\d{1,3}(?:\s\d{3})+|\d+)(?=\s*(?:₽|руб|[–-]\s*\d[\d\s]*(?:₽|руб)))/g;

export function staleInArticles(articles: Article[], was: Prices, now: Prices): StaleHit[] {
  const changes = priceChanges(was, now);
  if (!changes.length) return [];
  const out: StaleHit[] = [];
  for (const a of articles) {
    const seen = new Set<string>();
    for (const p of parts(a)) {
      const money = new Set([...p.text.matchAll(MONEY)].map((m) => Number(m[1].replace(/\s/g, ""))));
      if (!money.size) continue;
      // диаметр берём из самого близкого места, где он назван: предложение → строка таблицы → заголовок
      const near = p.about.map(radii).find((r) => r.length) ?? [];
      const all = p.about.join(" ");
      for (const c of changes) {
        if (c.words && !c.words.test(all)) continue;
        if (c.diam.length && near.length && !c.diam.some((d) => near.includes(d))) continue;
        for (const [old, cur] of c.pairs) {
          const key = `${p.shown ?? p.text}|${old}`;
          if (!money.has(old) || seen.has(key)) continue;
          seen.add(key);
          out.push({ slug: a.slug, name: a.h1, was: rub(old), now: cur, label: c.label, text: p.shown ?? (p.text.length > 160 ? cut(p.text, old) : p.text) });
        }
      }
    }
  }
  return out;
}

/** Около 160 знаков вокруг суммы — чтобы её было легко найти в редакторе */
function cut(s: string, n: number) {
  const m = [...s.matchAll(MONEY)].find((x) => Number(x[1].replace(/\s/g, "")) === n);
  const i = m?.index ?? 0, a = Math.max(0, i - 90), b = Math.min(s.length, i + 70);
  return `${a ? "…" : ""}${s.slice(a, b).trim()}${b < s.length ? "…" : ""}`;
}
