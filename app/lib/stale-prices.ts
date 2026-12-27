import { staleInArticles } from "./article-prices";
import { getCheckedPrices, getPrices } from "./store";
import { listPublished } from "./texts/articles";

/** Места в опубликованных статьях (с правками владельца), где осталась цена до правки прайса */
export async function staleArticlePrices() {
  const [was, now] = await Promise.all([getCheckedPrices(), getPrices()]);
  return JSON.stringify(was) === JSON.stringify(now) ? [] : staleInArticles(await listPublished(), was, now);
}
