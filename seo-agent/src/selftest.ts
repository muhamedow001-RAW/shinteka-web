// Самопроверка конвейера без API: `npm run selftest`. Ловит регрессии автопроверок и плана тем.
import "./demo-catalog.ts"; // до site.ts: стабильный каталог для проверок
import assert from "node:assert/strict";
import { listArticles, sitePaths, type AgentDraft } from "./site.ts";
import { runChecks } from "./checks.ts";
import { loadPlan, parseCsv, pickTopics, topicsFromQueries } from "./topics.ts";
import { templateArticle } from "./template.ts";

const paths = await sitePaths();
const articles = await listArticles();
const plan = loadPlan();
let n = 0;
const ok = (name: string, fn: () => void) => { fn(); n++; console.log(`✓ ${name}`); };

ok("в плане темы всех рубрик без дублей slug, на неделю хватает 7+7", () => {
  assert.equal(new Set(plan.map((t) => t.slug)).size, plan.length);
  assert.ok(plan.filter((t) => t.section === "voprosy").length >= 7);
  assert.ok(plan.filter((t) => t.section === "blog").length >= 7);
});
ok("ссылки-подсказки плана существуют на сайте", () => {
  const dead = plan.flatMap((t) => t.links.filter((h) => !paths.has(h)).map((h) => `${t.slug}: ${h}`));
  assert.deepEqual(dead, []);
});
ok("опубликованные темы не выбираются повторно", () => {
  const picked = pickTopics(40, articles, plan, []);
  for (const a of articles) assert.ok(!picked.some((t) => t.slug === a.slug));
});

// проверяем приём новой темы: slug не должен быть занят. Все темы плана вышли — берём тему с пробным slug
const topic = { ...plan[0], slug: "proverka-priema" };
const good = templateArticle(topic, paths);
const failed = (d: AgentDraft) => runChecks(d, { others: articles, paths, keyword: topic.keyword }).filter((c) => !c.ok).map((c) => c.name);

ok("шаблон проходит все проверки", () => assert.deepEqual(failed(good), []));

const qTopic = plan.find((t) => t.section === "voprosy")!;
const qGood = templateArticle(qTopic, paths);
const qFailed = (d: AgentDraft) => runChecks(d, { others: articles, paths, keyword: qTopic.keyword }).filter((c) => !c.ok).map((c) => c.name);
ok("вопрос-ответ: шаблон проходит проверки", () => assert.deepEqual(qFailed(qGood), []));
ok("вопрос-ответ: без короткого ответа и без «?» в H1 — не проходит", () => {
  const f = qFailed({ ...qGood, answer: "", h1: qGood.h1.replace(/\?\s*$/, "") });
  assert.ok(f.some((x) => x.startsWith("Короткий ответ")));
  assert.ok(f.includes("H1 — вопрос"));
});
ok("источники: нормы без источников и ссылки не на первоисточник — не проходит", () => {
  assert.ok(failed({ ...good, sources: [] }).some((x) => x.startsWith("Источники")));
  assert.ok(failed({ ...good, sources: [{ title: "форум", url: "https://www.drive2.ru/x" }] }).some((x) => x.startsWith("Источники")));
  assert.ok(failed({ ...good, sources: [{ title: "КоАП", url: "http://www.consultant.ru/x" }] }).some((x) => x.startsWith("Источники")));
  assert.deepEqual(failed({ ...good, sources: [{ title: "ПДД", url: "https://www.consultant.ru/document/cons_doc_LAW_2709/" }] }), []);
});
ok("закон о рекламе и выдуманный опыт ловятся; drive2 — как сторонний сайт", () => {
  for (const bad of ["Это самый надёжный выбор.", "Лучший шиномонтаж района.", "Мы сами ездили на этих шинах.", "Наш клиент рассказал, что доволен."]) {
    const d = { ...good, blocks: [...good.blocks, { type: "p" as const, text: bad }] };
    assert.ok(failed(d).includes("Без запрещённых обещаний и выдумок"), bad);
  }
  const d = { ...good, blocks: [...good.blocks, { type: "p" as const, text: "На drive2 пишут, что…" }] };
  assert.ok(failed(d).includes("Без упоминания конкурентов"));
});

ok("запрещённые обещания ловятся", () => {
  for (const bad of ["Мы лучшие в городе.", "Гарантия 100 на всё.", "Шинтека — №1 в Петербурге.", "Тормозной путь короче на 30%.", "По данным исследований шипы лучше.", "Самые низкие цены.",
    "Балансировка и ниппели включены.", "Итог с монтажом без доплат.", "Год производства видно до оплаты.", "Год выпуска указан в карточке каждой шины.", "Время записи держим, без очереди.", "Переобуем за 40 минут.", "Запишитесь на шиномонтаж.", "Запись на шиномонтаж онлайн.", "Онлайн-запись на любую точку."]) {
    const d = { ...good, blocks: [...good.blocks, { type: "p" as const, text: bad }] };
    assert.ok(failed(d).includes("Без запрещённых обещаний и выдумок"), bad);
  }
});
ok("конкуренты ловятся", () => {
  const d = { ...good, blocks: [...good.blocks, { type: "p" as const, text: "В отличие от Колёса Даром, у нас…" }] };
  assert.ok(failed(d).includes("Без упоминания конкурентов"));
});
ok("бренд и размер не из каталога ловятся", () => {
  const d = { ...good, blocks: [...good.blocks, { type: "p" as const, text: "Например, Michelin X-Ice в размере 255/40 R19." }] };
  assert.ok(failed(d).includes("Факты по каталогу (бренды и размеры есть у нас)"));
});
ok("«Ikon» в тексте — это «Ikon Tyres» из списка брендов сайта, не чужой бренд", () => {
  const d = { ...good, blocks: [...good.blocks, { type: "p" as const, text: "Например, шины Ikon с шипами." }] };
  assert.ok(!failed(d).includes("Факты по каталогу (бренды и размеры есть у нас)"));
});
ok("прежние имена брендов (Nokian, Continental) в контексте истории — не «чужой бренд»", () => {
  const d = { ...good, blocks: [...good.blocks, { type: "p" as const, text: "Бывший завод Nokian Tyres теперь выпускает Ikon; завод Continental в Калуге делает Gislaved." }] };
  assert.ok(!failed(d).includes("Факты по каталогу (бренды и размеры есть у нас)"));
});
ok("мёртвая ссылка ловится", () => {
  const d = { ...good, relatedLinks: [...good.relatedLinks, { href: "/shiny/nokian/", label: "Nokian" }] };
  assert.ok(failed(d).some((x) => x.startsWith("Ссылки живые")));
});
ok("HTML и markdown ловятся", () => {
  for (const t of ["<script>alert(1)</script>", "**жирный**", "[ссылка](https://x.ru)"]) {
    const d = { ...good, blocks: [...good.blocks, { type: "p" as const, text: t }] };
    assert.ok(failed(d).includes("Нет HTML и markdown"), t);
  }
});
ok("копия существующей статьи не проходит уникальность", () => {
  const src = articles[0];
  const d: AgentDraft = { ...good, blocks: src.blocks };
  assert.ok(failed(d).includes("Уникальность против своих статей"));
});
ok("длинный title и короткий description ловятся", () => {
  const f = failed({ ...good, title: "x".repeat(71), description: "коротко" });
  assert.ok(f.includes("Title ≤ 70") && f.includes("Description 120–160"));
});
ok("CSV Вебмастера: точка с запятой, кавычки, русские колонки", () => {
  const rows = parseCsv('﻿Запрос;Показы;Клики;Позиция\n"шины 205/55 r16 спб";120;3;"8,4"\nкороткий;1;0;2\n');
  assert.equal(rows[1][0], "шины 205/55 r16 спб");
  const topics = topicsFromQueries([{ query: rows[1][0], impressions: 120, clicks: 3, position: 8.4 }], []); // без статей сайта — тест не зависит от контента
  assert.equal(topics.length, 1);
  assert.match(topics[0].slug, /^shiny-205-55-r16-spb$/);
});

// Приём в сайт — на копии данных во временной папке (настоящий app/content не трогаем)
{
  const { mkdtempSync, cpSync, rmSync, writeFileSync } = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const real = process.env.SHINTEKA_CONTENT_DIR!;
  const tmp = mkdtempSync(path.join(os.tmpdir(), "shinteka-content-"));
  cpSync(real, tmp, { recursive: true });
  process.env.SHINTEKA_CONTENT_DIR = tmp;
  // испытательный период с нуля — независимо от реального счётчика одобрений
  writeFileSync(path.join(tmp, "agent-settings.json"), JSON.stringify({ autopublish: false, trialRequired: 5, approvedCount: 0 }, null, 2) + "\n");
  try {
    const c = await import("../../app/lib/content.ts");
    const checks = runChecks(good, { others: articles, paths, keyword: topic.keyword });
    const a1 = await c.ingestFromAgent(good, checks);
    const a2 = await c.ingestFromAgent(good, checks);
    ok("приём: повтор своего черновика заменяет его, без «-2»", () => assert.equal(a2.slug, good.slug));
    await c.approveArticle(a1.slug);
    const a3 = await c.ingestFromAgent(good, checks);
    const bad = await c.ingestFromAgent({ ...good, slug: "plohaya" }, [...checks, { name: "x", ok: false, note: "" }]);
    ok("приём: прошла проверки → draft (испытательный период)", () => assert.equal(a1.status, "draft"));
    ok("приём: опубликованный slug не трогаем — новый получает суффикс", () => assert.equal(a3.slug, `${good.slug}-2`));
    ok("приём: не прошла проверки → checks_failed", () => assert.equal(bad.status, "checks_failed"));
    await assert.rejects(c.setAutopublish(true));
    ok("автопубликацию нельзя включить до 5 одобрений", () => undefined);
    for (const s of [a3.slug, bad.slug]) await c.approveArticle(s);
    await c.approveArticle(a1.slug); // повторное одобрение не считается
    const count = (await c.getSettings()).approvedCount;
    ok("одобрение считает только новые материалы агента", () => assert.equal(count, 3));
    for (let i = 0; i < 2; i++) await c.approveArticle((await c.ingestFromAgent({ ...good, slug: `extra-${i}` }, checks)).slug);
    await c.setAutopublish(true);
    const auto = await c.ingestFromAgent({ ...good, slug: "auto" }, checks);
    ok("после 5 одобрений и включения — автопубликация прошедших проверки", () => assert.equal(auto.status, "published"));
    const autoBad = await c.ingestFromAgent({ ...good, slug: "auto-bad" }, [{ name: "x", ok: false, note: "" }]);
    ok("…а не прошедшие — всё равно checks_failed", () => assert.equal(autoBad.status, "checks_failed"));
  } finally {
    process.env.SHINTEKA_CONTENT_DIR = real;
    rmSync(tmp, { recursive: true, force: true });
  }
}

console.log(`\nВсе ${n} проверок пройдены`);
