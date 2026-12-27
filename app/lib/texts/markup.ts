/**
 * Простая разметка внутри текстов из админки: [слова](/адрес/), **жирно**, {подстановка}.
 * Разбирается в список кусков и рисуется элементами React — HTML из текста никогда не исполняется.
 */
import { GLOBAL_VARS, type Vars } from "./types";

export type Token = { t: "text"; s: string } | { t: "b"; c: Token[] } | { t: "a"; href: string; c: Token[] };

const RE = /\[([^\[\]\n]{1,300})\]\(([^()\s]{1,400})\)|\*\*((?:(?!\*\*).)+)\*\*/g;
const VAR = /\{([^{}\n]{1,40})\}/g;
/** [Позвоните](телефон) — ссылка на общий номер, чтобы не переписывать его в каждом тексте */
export const PHONE_LINK = "телефон";

/** Свои страницы (/…, #…), https, почта и телефон. javascript:, data:, //чужой.сайт — нет */
export function safeHref(h: string): string {
  const s = h.trim();
  if (s.length > 400 || /[\s"'<>\\\u0000-\u001f\u007f]/.test(s)) return "";
  if (/^\/(?!\/)/.test(s) || /^#[\w-]+$/.test(s)) return s;
  if (/^https:\/\/[\p{L}\p{N}.-]+\.[\p{L}]{2,}(:\d+)?([/?#].*)?$/u.test(s)) return s;
  if (/^tel:\+?\d{5,15}$/.test(s) || /^mailto:[^@?&]+@[\w.-]+$/.test(s)) return s;
  return "";
}

export const fill = (s: string, vars: Vars) => s.replace(VAR, (m, k: string) => (Object.hasOwn(vars, k) ? String(vars[k] ?? "") : m));

/** Нет данных для подстановки (null) — предложение с ней пропускаем: лучше промолчать, чем показать «от  ₽» */
const unknown = (s: string, vars: Vars) => [...s.matchAll(VAR)].some((m) => vars[m[1]] === null);
const sentences = (s: string) => s.split(/(?<=[.!?…])\s+/);
/** Есть данные для первого предложения */
export const knownStart = (s = "", vars: Vars) => !unknown(sentences(s)[0], vars);
export function dropUnknown(s: string, vars: Vars): string {
  if (!unknown(s, vars)) return s;
  return s.split(/\n{2,}/).map((p) => sentences(p).filter((x) => !unknown(x, vars)).join(" ")).filter(Boolean).join("\n\n");
}

export function parse(s: string, vars: Vars = {}): Token[] {
  const out: Token[] = [];
  let at = 0;
  const push = (x: string) => { if (x) out.push({ t: "text", s: fill(x, vars) }); };
  for (const m of s.matchAll(RE)) {
    push(s.slice(at, m.index));
    at = m.index + m[0].length;
    if (m[3] !== undefined) out.push({ t: "b", c: parse(m[3], vars) });
    else {
      const href = m[2] === PHONE_LINK ? String(vars["телефон-ссылка"] ?? "") : safeHref(m[2]);
      if (href) out.push({ t: "a", href, c: parse(m[1], vars) });
      else out.push(...parse(m[1], vars)); // плохая ссылка — показываем просто слова
    }
  }
  push(s.slice(at));
  return out;
}

/** Текст без разметки — для подписей, поиска и JSON-LD */
export const plain = (s: string, vars: Vars = {}): string => parse(s, vars).map(function f(x: Token): string { return x.t === "text" ? x.s : x.c.map(f).join(""); }).join("");

/** Что не так с разметкой — человеческими словами; null — всё в порядке */
export function markupError(s: string, vars: Record<string, string> = {}): string | null {
  for (const m of s.matchAll(RE)) if (m[2] && m[2] !== PHONE_LINK && !safeHref(m[2])) return `Ссылка «${m[2]}» не подходит: нужна страница сайта (/dostavka/) или адрес с https://`;
  for (const m of s.matchAll(VAR)) if (!Object.hasOwn(GLOBAL_VARS, m[1]) && !Object.hasOwn(vars, m[1])) return `Неизвестная подстановка {${m[1]}} — уберите фигурные скобки или верните как было`;
  const bare = (x: string) => x.replace(RE, (_, a, _h, b) => a ?? b ?? "");
  const rest = bare(bare(s)); // жирное внутри ссылки и наоборот
  if (/\]\(/.test(rest)) return "Проверьте ссылку: [слова](/адрес/) — без пробелов в адресе";
  if (rest.includes("**")) return "Проверьте жирный текст: с обеих сторон должно быть по две звёздочки";
  return null;
}
