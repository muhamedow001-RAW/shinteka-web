import "server-only";
import { getArticle } from "../content";
import { articleDef } from "./articles";
import { findPage } from "./registry";
import type { PageDef } from "./types";

/** Описание страницы или опубликованной статьи («stati/<адрес>») */
export async function defOf(id: string): Promise<PageDef | null> {
  if (!id.startsWith("stati/")) return findPage(id);
  const a = await getArticle(id.slice(6));
  return a?.status === "published" ? articleDef(a) : null;
}
