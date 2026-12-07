// Мост к сайту: тот же модуль хранилища, что использует Next (app/lib/content.ts), по относительному пути.
// Агент НЕ ходит по HTTP — пишет в app/content/*.json через ingestFromAgent (статус решает сайт).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const AGENT_ROOT = path.resolve(here, "..");
export const APP_ROOT = path.resolve(AGENT_ROOT, "../app");

// content.ts читает папку данных из переменной; задаём до первого вызова
process.env.SHINTEKA_CONTENT_DIR ??= path.join(APP_ROOT, "content");
// каталог — тот же, что видит покупатель: копия Tires Sync в app/data, если сайт на ней (иначе демо)
process.env.SHINTEKA_DATA_DIR ??= path.join(APP_ROOT, "data");
if (!process.env.CATALOG_SOURCE && fs.existsSync(path.join(APP_ROOT, "data", "ts-catalog.json"))) process.env.CATALOG_SOURCE = "ts";

export {
  articlePath,
  blocksText,
  canAutopublish,
  getSettings,
  ingestFromAgent,
  listArticles,
  listPublished,
  sitePaths,
  SLUG_RE,
  type AgentDraft,
  type Article,
  type Block,
  type Check,
} from "../../app/lib/content.ts";
export { allBrands, brandsInStock, sizesList } from "../../app/lib/catalog.ts";
import { SEED_PRICES, setFull } from "../../app/lib/prices.ts";
/** Полный шиномонтаж комплекта (4 колеса, легковой) по диаметру — из прайса владельца */
export const MOUNTING_PRICE: Record<number, number> = Object.fromEntries([13, 14, 15, 16, 17, 18, 19, 20, 21, 22].map((d) => [d, setFull(SEED_PRICES, "car", d)]));
