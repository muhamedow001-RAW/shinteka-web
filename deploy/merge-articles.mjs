// Слияние статей при обновлении сайта (вызывает update.sh; можно запустить отдельно с --out в другой файл).
//
// articles.json меняют с двух сторон: в git приходят новые и переписанные статьи, на сервере админка меняет статус
// («Опубликовать», «Снять»). Затирать нельзя ни то, ни другое, поэтому сравниваем с базой — версией из git,
// которая была влита в прошлый раз:
//   изменилось только в git      → берём из git
//   изменилось только на сервере → оставляем сервер
//   изменилось с обеих сторон    → оставляем сервер и пишем в отчёт
//   статья только в git          → добавляем;  статья только на сервере → оставляем (ничего не удаляем)
// Статус (status, publishedAt, reviewNote) и текст (всё остальное) сравниваются отдельно: статью опубликовали
// на сервере, а текст поправили в git — сойдутся оба изменения.
//
// node merge-articles.mjs --live <файл> --new <файл> --out <файл> [--base <файл>]
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";

const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const fail = (m) => {
  console.error(`merge-articles: ${m}`);
  process.exit(2);
};

/** Файл → Map(slug → статья). Нет файла — null; битый файл — ошибка: затирать его нельзя. */
function load(file, required) {
  if (!file || !existsSync(file)) return required ? fail(`нет файла ${file}`) : null;
  let list;
  try {
    list = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    fail(`${file}: ${e.message}`);
  }
  if (!Array.isArray(list) || list.some((a) => !a || typeof a.slug !== "string")) fail(`${file}: ожидался список статей со slug`);
  const map = new Map(list.map((a) => [a.slug, a]));
  if (map.size !== list.length) fail(`${file}: повторяются slug`);
  return map;
}

const STATUS = ["status", "publishedAt", "reviewNote"];
/** Сравнение без учёта порядка ключей */
const canon = (v) =>
  Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v;
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const part = (a, status) => Object.fromEntries(Object.entries(a).filter(([k]) => STATUS.includes(k) === status));

const [live, next, base] = [load(arg("live")), load(arg("new"), true), load(arg("base"))];
const out = arg("out") ?? fail("не задан --out");
const report = { added: [], updated: [], keptServer: [], conflicts: [], onlyServer: [] };
const result = [];

for (const [slug, mine] of live ?? []) {
  const theirs = next.get(slug);
  if (!theirs) {
    report.onlyServer.push(slug);
    result.push(mine);
    continue;
  }
  const old = base?.get(slug);
  const merged = {};
  let took = false;
  for (const status of [false, true]) {
    const [m, t, o] = [part(mine, status), part(theirs, status), old && part(old, status)];
    if (same(m, t)) Object.assign(merged, m);
    else if (o && same(m, o)) {
      Object.assign(merged, t);
      took = true;
    } else {
      Object.assign(merged, m);
      const list = o && same(t, o) ? report.keptServer : report.conflicts;
      list.push(`${slug} (${status ? "статус" : "текст"})`);
    }
  }
  if (took) report.updated.push(slug);
  // порядок полей — как был на сервере, чтобы файл не «дрожал»
  const order = [...new Set([...Object.keys(mine), ...Object.keys(theirs)])].filter((k) => k in merged);
  result.push(Object.fromEntries(order.map((k) => [k, merged[k]])));
}
for (const [slug, a] of next)
  if (!live?.has(slug)) {
    report.added.push(slug);
    result.push(a);
  }

const text = JSON.stringify(result, null, 2) + "\n"; // тот же вид, что пишет сайт (app/lib/content.ts)
const tmp = `${out}.${process.pid}.tmp`;
writeFileSync(tmp, text, "utf8");
renameSync(tmp, out);

const line = (name, list) => list.length && console.log(`  ${name}: ${list.length} — ${list.slice(0, 10).join(", ")}${list.length > 10 ? " …" : ""}`);
console.log(`  статей: ${result.length}`);
line("новые из git", report.added);
line("обновлены из git", report.updated);
line("изменены только на сервере, оставлены", report.keptServer);
line("есть только на сервере, оставлены", report.onlyServer);
line("РАСХОЖДЕНИЕ (менялись и в git, и на сервере) — оставлен сервер", report.conflicts);
