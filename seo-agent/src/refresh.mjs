// Обновить опубликованные статьи из файла правок (скилл topic-research, шаг «обновить старое»):
//   npm run refresh -- work/refresh-<дата>.json   → затем npm run audit
import { readFileSync, writeFileSync } from "node:fs";
const file = new URL("../../app/content/articles.json", import.meta.url);
const raw = JSON.parse(readFileSync(file, "utf8"));
const list = Array.isArray(raw) ? raw : raw.articles;
const patch = JSON.parse(readFileSync(process.argv[2], "utf8"));
const now = new Date().toISOString();
for (const [slug, p] of Object.entries(patch)) {
  const a = list.find((x) => x.slug === slug);
  if (!a) { console.log("нет статьи", slug); continue; }
  Object.assign(a, p, { updatedAt: now, reviewNote: `Обновлено по исследованию спроса (Вордстат, подсказки Яндекса и Google) и факт-чеку, ${now.slice(0, 10)}.` });
  console.log("обновлено", slug);
}
writeFileSync(file, JSON.stringify(raw, null, 2) + "\n");
