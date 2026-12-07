// Выбор темы: из контент-плана topics.json и/или из выгрузки запросов Вебмастера / Search Console.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { AGENT_ROOT, type Article } from "./site.ts";
import { keyInText } from "./checks.ts";

export const TopicSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  keyword: z.string().min(2),
  title: z.string().min(5),
  angle: z.string().default(""),
  priority: z.number().int().min(1).max(3).default(2),
  links: z.array(z.string()).default([]),
  source: z.enum(["plan", "queries"]).default("plan"),
  /** рубрика: советы (гайд), вопросы-ответы, блог */
  section: z.enum(["sovety", "voprosy", "blog"]).default("sovety"),
  category: z.enum(["shiny", "diski", "shinomontazh"]).optional(),
  /** Спрос по исследованию (скилл topic-research): Вордстат, подсказки Яндекса/Google, тренды */
  demand: z.object({
    /** точная частотность «!слово» в месяц: СПб+ЛО и вся Россия */
    spb: z.number().int().min(0).optional(),
    ru: z.number().int().min(0).optional(),
    /** месяцы пика (1–12) по графику Вордстата / Google Trends */
    peak: z.array(z.number().int().min(1).max(12)).default([]),
    checked: z.string().optional(),
  }).optional(),
  /** Вопросы из поиска (подсказки, «похожие запросы») — закрыть в h2 и FAQ */
  questions: z.array(z.string()).default([]),
});
export type Topic = z.infer<typeof TopicSchema>;

/** Запрос-вопрос → рубрика «Вопросы и ответы» (под быстрые ответы Алисы и Google) */
export const QUESTION_RE = /^(как|когда|можно|нужно|нужна|нужен|сколько|что|почему|зачем|какая|какие|какой|чем|где|ли)\s|\?\s*$/iu;

export function loadPlan(file = path.join(AGENT_ROOT, "topics.json")): Topic[] {
  const raw = JSON.parse(readFileSync(file, "utf8")) as { topics: unknown[] };
  return raw.topics.map((t) => TopicSchema.parse(t));
}

const TR: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
export const translit = (s: string) =>
  s.toLowerCase().split("").map((ch) => TR[ch] ?? ch).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);

/** Простой CSV-парсер: кавычки, запятая или точка с запятой (Вебмастер отдаёт оба варианта) */
export function parseCsv(text: string): string[][] {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  return lines.map((line) => {
    const out: string[] = [];
    let cur = "";
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === sep) { out.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  });
}

export interface QueryRow { query: string; impressions: number; clicks: number; position: number }

/** Выгрузка запросов: колонки ищем по названию (рус/англ), лишние игнорируем */
export function loadQueries(file = path.join(AGENT_ROOT, "input", "queries.csv")): QueryRow[] {
  if (!existsSync(file)) return [];
  const rows = parseCsv(readFileSync(file, "utf8"));
  if (rows.length < 2) return [];
  const head = rows[0].map((h) => h.toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.some((n) => h.includes(n)));
  const qi = col("query", "запрос", "top queries");
  const ii = col("impressions", "показ", "shows");
  const ci = col("clicks", "клик");
  const pi = col("position", "позици");
  if (qi < 0) return [];
  const num = (s: string | undefined) => Number(String(s ?? "").replace(/\s/g, "").replace(",", ".")) || 0;
  return rows.slice(1).map((r) => ({ query: r[qi] ?? "", impressions: num(r[ii]), clicks: num(r[ci]), position: num(r[pi]) })).filter((r) => r.query.length >= 4);
}

/** Запросы, по которым нас показывают, но мы ниже топ-5 и статьи под них нет, — кандидаты в темы */
export function topicsFromQueries(rows: QueryRow[], existing: Article[]): Topic[] {
  return rows
    .filter((r) => r.impressions >= 10 && (r.position === 0 || r.position > 5))
    .filter((r) => !existing.some((a) => keyInText(r.query, `${a.h1} ${a.keywords.join(" ")}`)))
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 20)
    .map((r) => TopicSchema.parse({ slug: translit(r.query), keyword: r.query, title: r.query, angle: `запрос из выгрузки: ${r.impressions} показов, позиция ${r.position || "нет"}`, priority: 1, source: "queries", section: QUESTION_RE.test(r.query) ? "voprosy" : "sovety" }));
}

/** Следующие n тем: сначала запросы из выгрузки, потом план по приоритету. Без дублей уже существующих статей (любой статус). */
/**
 * live — страницы, которые сейчас есть на сайте (sitePaths). Тема, ведущая в каталог на пустую страницу
 * (размера или бренда сейчас нет в фиде Tires Sync), пропускается — вернётся, когда товар появится.
 */
export function pickTopics(n: number, existing: Article[], plan = loadPlan(), queries = loadQueries(), section?: Topic["section"], live?: { has(path: string): boolean }): Topic[] {
  const taken = new Set(existing.map((a) => a.slug));
  const covered = (t: Topic) =>
    taken.has(t.slug) || existing.some((a) => a.keywords.some((k) => k.toLowerCase() === t.keyword.toLowerCase()));
  // приоритет → тема в сезон (месяц пика сейчас или следующий) → частотность СПб/РФ
  const m = new Date().getMonth() + 1, next = (m % 12) + 1;
  const inSeason = (t: Topic) => (t.demand?.peak.some((x) => x === m || x === next) ? 1 : 0);
  const vol = (t: Topic) => t.demand?.spb ?? Math.round((t.demand?.ru ?? 0) / 20);
  const pool = [...topicsFromQueries(queries, existing), ...[...plan].sort((a, b) => a.priority - b.priority || inSeason(b) - inSeason(a) || vol(b) - vol(a))];
  const out: Topic[] = [];
  for (const t of pool) {
    if (out.length >= n) break;
    if (section && t.section !== section) continue;
    if (covered(t) || out.some((o) => o.slug === t.slug)) continue;
    if (live && t.links.some((h) => h.startsWith("/shiny/") && !live.has(h))) continue;
    out.push(t);
  }
  return out;
}
