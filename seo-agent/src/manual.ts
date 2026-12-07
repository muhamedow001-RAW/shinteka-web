// Режим без платного API: статьи пишет и проверяет Claude Code (подписка), а агент готовит задание и проверяет результат.
//
//   npm run brief -- --week [--n 1]    по n тем (7 по умолчанию) на «Вопросы» и «Блог» → work/<дата>/BRIEF.md
//   npm run brief -- --section voprosy --n 2
//   npm run ingest                     принять готовые work/<дата>/<slug>.json: автопроверки + факт-чек → сайт (черновик/публикация)
//   npm run ingest -- work/2026-12-02/x.json   один файл
//
// Файл статьи: { "article": <ArticleOut>, "factcheck": <FactReport> } — схемы в BRIEF.md.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { AGENT_ROOT, MOUNTING_PRICE, articlePath, ingestFromAgent, listArticles, sitePaths, type Check } from "./site.ts";
import { allOk, runChecks } from "./checks.ts";
import { ArticleOut, SYSTEM, buildPrompt, toDraft } from "./generate.ts";
import { FACT_SYSTEM, FactReport, reportToCheck } from "./factcheck.ts";
import { loadPlan, pickTopics, type Topic } from "./topics.ts";

const mskDate = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const WORK = path.join(AGENT_ROOT, "work");

export const ManualFile = z.object({ article: ArticleOut, factcheck: FactReport });

async function brief(argv: string[]) {
  const week = argv.includes("--week");
  const si = argv.indexOf("--section");
  const sec = (si >= 0 ? argv[si + 1] : undefined) as Topic["section"] | undefined;
  const ni = argv.indexOf("--n");
  const n = Math.max(1, Math.min(14, Number(argv[ni + 1]) || 7));
  const existing = await listArticles();
  const live = await sitePaths(); // темы, ведущие на пустые страницы каталога, пропускаем
  const topics = week
    ? (["voprosy", "blog"] as const).flatMap((s) => pickTopics(n, existing, undefined, undefined, s, live))
    : pickTopics(n, existing, undefined, undefined, sec, live);
  if (!topics.length) {
    console.log("Свободных тем нет: дополните topics.json");
    return;
  }
  const paths = await sitePaths();
  const dir = path.join(WORK, mskDate());
  mkdirSync(dir, { recursive: true });
  const schema = JSON.stringify(z.toJSONSchema(ManualFile), null, 1);
  const parts = topics.map((t, i) => `## ${i + 1}. ${t.title}

Файл результата: \`work/${mskDate()}/${t.slug}.json\`

${buildPrompt(t, { paths, existing, mountingPrice: MOUNTING_PRICE, fallback: false })}`);
  const md = `# Задание SEO-агента на ${mskDate()} — ${topics.length} материалов

Порядок для каждой темы:
1. Напиши материал по правилам редактора (раздел «Правила редактора») и заданию темы.
2. Проверь факты по правилам фактчекера (раздел «Правила фактчекера»): каждое утверждение с нормой, сроком или цифрой сверь с первоисточником через веб-поиск. Ошибку — исправь в тексте и проверь снова. В factcheck запиши итог по финальному тексту.
3. Сохрани JSON строго по схеме (раздел «Схема файла») в указанный файл.
4. После всех тем: \`npm run ingest\` — агент прогонит автопроверки и сохранит материалы на сайт (черновик или публикация — решает сайт).

# Правила редактора

${SYSTEM}

# Правила фактчекера

${FACT_SYSTEM}

# Схема файла

\`\`\`json
${schema}
\`\`\`

# Темы

${parts.join("\n\n---\n\n")}
`;
  const file = path.join(dir, "BRIEF.md");
  writeFileSync(file, md, "utf8");
  console.log(`Задание: ${path.relative(AGENT_ROOT, file)}`);
  for (const t of topics) console.log(`  ${t.section}: ${t.title} → work/${mskDate()}/${t.slug}.json`);
}

function listInputs(argv: string[]): string[] {
  const given = argv.filter((a) => a.endsWith(".json"));
  if (given.length) return given.map((f) => path.resolve(f));
  if (!existsSync(WORK)) return [];
  return readdirSync(WORK)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .flatMap((d) => readdirSync(path.join(WORK, d)).filter((f) => f.endsWith(".json")).map((f) => path.join(WORK, d, f)));
}

async function ingest(argv: string[]) {
  const files = listInputs(argv);
  if (!files.length) {
    console.log("Нет файлов статей в work/<дата>/");
    return;
  }
  const plan = loadPlan();
  const items: object[] = [];
  let failed = 0;
  for (const file of files) {
    const name = path.relative(AGENT_ROOT, file);
    let parsed;
    try {
      parsed = ManualFile.safeParse(JSON.parse(readFileSync(file, "utf8")));
    } catch (e) {
      parsed = { success: false as const, error: e };
    }
    if (!parsed.success) {
      failed++;
      console.error(`✗ ${name}: файл не по схеме — ${parsed.error instanceof z.ZodError ? z.prettifyError(parsed.error) : String(parsed.error)}`);
      items.push({ file: name, result: "error", error: "schema" });
      continue;
    }
    const { article, factcheck } = parsed.data;
    const topic = plan.find((t) => t.slug === article.slug);
    if (!topic) {
      failed++;
      console.error(`✗ ${name}: slug «${article.slug}» нет в topics.json`);
      items.push({ file: name, result: "error", error: "unknown slug" });
      continue;
    }
    const draft = toDraft(article, topic);
    const others = (await listArticles()).filter((a) => a.slug !== topic.slug);
    const checks: Check[] = runChecks(draft, { others, paths: await sitePaths(), keyword: topic.keyword });
    checks.push(reportToCheck(factcheck));
    const saved = await ingestFromAgent(draft, checks);
    console.log(`${allOk(checks) ? "✓" : "✗"} ${articlePath(saved)} — статус «${saved.status}»`);
    for (const c of checks.filter((x) => !x.ok)) console.log(`    ${c.name}: ${c.note}`);
    items.push({ file: name, slug: saved.slug, status: saved.status, checks, result: "saved" });
    // не прошёл проверки — файл остаётся в work/ на исправление (WEEKLY.md, шаг 4)
    if (!allOk(checks)) { failed++; continue; }
    // принятый файл — в done/, чтобы не принять дважды
    const done = path.join(path.dirname(file), "done");
    mkdirSync(done, { recursive: true });
    renameSync(file, path.join(done, path.basename(file)));
  }
  const logDir = path.join(AGENT_ROOT, "runs");
  mkdirSync(logDir, { recursive: true });
  const log = path.join(logDir, `${mskDate()}.json`);
  const prev: object[] = existsSync(log) ? JSON.parse(readFileSync(log, "utf8")) : [];
  prev.push({ kind: "ingest", at: new Date().toISOString(), model: "claude-code (подписка)", items });
  writeFileSync(log, JSON.stringify(prev, null, 2) + "\n", "utf8");
  if (failed) process.exitCode = 1;
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === "brief") await brief(rest);
else if (mode === "ingest") await ingest(rest);
else throw new Error("Режимы: brief, ingest");
