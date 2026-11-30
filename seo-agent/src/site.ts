// Мост к сайту: тот же модуль хранилища, что использует Next (app/lib/content.ts), по относительному пути.
// Агент НЕ ходит по HTTP — пишет в app/content/*.json через ingestFromAgent (статус решает сайт).
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const AGENT_ROOT = path.resolve(here, "..");
export const APP_ROOT = path.resolve(AGENT_ROOT, "../app");

// content.ts читает папку данных из переменной; задаём до первого вызова
process.env.SHINTEKA_CONTENT_DIR ??= path.join(APP_ROOT, "content");

export {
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
export { BRANDS, MOUNTING_PRICE, SIZES_LIST } from "../../app/lib/catalog.ts";
