// SEO-конвейер Шинтеки. Это workflow в коде, а не свободный агент:
// тема → генерация (Claude API) → автопроверки → ingestFromAgent (статус решает сайт) → лог прогона.
//
//   npm run once                 одна статья
//   npm run batch -- --n 3       несколько статей подряд
//   npm run once -- --dry-run    без API: шаблонная статья, проверки, лог; в сайт не пишет
//   npm run audit                проверить все опубликованные статьи и выдать список правок
//   --no-fallback                без серверного фолбэка модели (или SEO_AGENT_FALLBACK=0)
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { AGENT_ROOT, MOUNTING_PRICE, canAutopublish, getSettings, ingestFromAgent, listArticles, listPublished, sitePaths, type Check } from "./site.ts";
import { allOk, runChecks } from "./checks.ts";
import { GenerationError, MODEL, generateArticle } from "./generate.ts";
import { templateArticle } from "./template.ts";
import { pickTopics, type Topic } from "./topics.ts";

interface Args { mode: "once" | "batch" | "audit"; n: number; dryRun: boolean; fallback: boolean }

function parseArgs(argv: string[]): Args {
  const mode = (argv[0] ?? "once") as Args["mode"];
  if (!["once", "batch", "audit"].includes(mode)) throw new Error(`Неизвестный режим: ${mode}. Есть: once, batch, audit`);
  const ni = argv.indexOf("--n");
  const n = mode === "batch" ? Math.max(1, Math.min(10, Number(argv[ni + 1]) || 3)) : 1;
  return { mode, n, dryRun: argv.includes("--dry-run"), fallback: !argv.includes("--no-fallback") && process.env.SEO_AGENT_FALLBACK !== "0" };
}

interface RunItem {
  topic: string;
  slug: string;
  source: Topic["source"];
  result: "saved" | "dry-run" | "error";
  status?: string;
  checks?: Check[];
  error?: string;
  model?: string;
  usage?: { input: number; output: number; cacheRead: number };
  fallbackUsed?: boolean;
}

function writeLog(entry: object): string {
  const dir = path.join(AGENT_ROOT, "runs");
  mkdirSync(dir, { recursive: true });
  const mskDate = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // дата по Москве
  const file = path.join(dir, `${mskDate}.json`);
  const prev: object[] = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  prev.push(entry);
  writeFileSync(file, JSON.stringify(prev, null, 2) + "\n", "utf8");
  return file;
}

const short = (checks: Check[]) => checks.filter((c) => !c.ok).map((c) => `  ✗ ${c.name}: ${c.note}`).join("\n") || "  ✓ все проверки пройдены";

async function generate(args: Args) {
  const started = new Date().toISOString();
  const existing = await listArticles();
  const topics = pickTopics(args.n, existing);
  if (!topics.length) console.log("Свободных тем нет: дополните topics.json или положите выгрузку запросов в input/queries.csv");
  const items: RunItem[] = [];

  for (const topic of topics) {
    console.log(`\n→ ${topic.title}  [${topic.slug}]`);
    const paths = await sitePaths();
    const others = (await listArticles()).filter((a) => a.slug !== topic.slug);
    try {
      let draft;
      let meta: Pick<RunItem, "model" | "usage" | "fallbackUsed"> = {};
      if (args.dryRun) {
        draft = templateArticle(topic, paths);
      } else {
        const g = await generateArticle(topic, { paths, existing: others, mountingPrice: MOUNTING_PRICE, fallback: args.fallback });
        draft = g.draft;
        meta = { model: g.model, usage: g.usage, fallbackUsed: g.fallbackUsed };
      }
      const checks = runChecks(draft, { others, paths, keyword: topic.keyword });
      console.log(short(checks));
      if (args.dryRun) {
        const would = !allOk(checks) ? "checks_failed" : (await canAutopublish()) ? "published" : "draft";
        console.log(`  dry-run: в сайт не пишем; статус был бы «${would}»`);
        items.push({ topic: topic.title, slug: draft.slug, source: topic.source, result: "dry-run", status: would, checks });
      } else {
        const saved = await ingestFromAgent(draft, checks);
        console.log(`  сохранено: /sovety/${saved.slug}/ — статус «${saved.status}»`);
        items.push({ topic: topic.title, slug: saved.slug, source: topic.source, result: "saved", status: saved.status, checks, ...meta });
      }
    } catch (e) {
      const err = e instanceof GenerationError ? e : new GenerationError("api", e instanceof Error ? e.message : String(e));
      console.error(`  ошибка (${err.kind}): ${err.message}`);
      items.push({ topic: topic.title, slug: topic.slug, source: topic.source, result: "error", error: `${err.kind}: ${err.message}` });
      if (!err.retryable && err.kind === "api") break; // ключ/права/запрос — дальше нет смысла
    }
  }

  const settings = await getSettings();
  const file = writeLog({ kind: "generate", started, finished: new Date().toISOString(), dryRun: args.dryRun, model: args.dryRun ? null : MODEL, fallback: args.fallback, settings, items });
  console.log(`\nЛог: ${path.relative(AGENT_ROOT, file)}`);
  if (items.some((i) => i.result === "error")) process.exitCode = 1;
}

/** Аудит: те же проверки по всем опубликованным статьям → список правок */
async function audit() {
  const published = await listPublished();
  const all = await listArticles();
  const paths = await sitePaths();
  const report = published.map((a) => {
    const checks = runChecks(a, { others: all.filter((o) => o.slug !== a.slug), paths, keyword: a.keywords[0] ?? a.h1 });
    return { slug: a.slug, author: a.author, fixes: checks.filter((c) => !c.ok).map((c) => `${c.name}: ${c.note}`) };
  });
  for (const r of report) console.log(`\n/sovety/${r.slug}/ (${r.author})\n${r.fixes.length ? r.fixes.map((f) => `  ✗ ${f}`).join("\n") : "  ✓ правок нет"}`);
  const file = writeLog({ kind: "audit", at: new Date().toISOString(), total: report.length, withFixes: report.filter((r) => r.fixes.length).length, report });
  console.log(`\nЛог: ${path.relative(AGENT_ROOT, file)}`);
}

const args = parseArgs(process.argv.slice(2));
await (args.mode === "audit" ? audit() : generate(args));
