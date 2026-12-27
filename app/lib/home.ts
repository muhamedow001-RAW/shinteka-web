/**
 * Прежний формат текстов главной (data/home.json, админка «Главная» до 27.12). Читается, пока владелец не сохранит главную
 * в разделе «Страницы и тексты»: его старые правки, порядок и скрытые блоки остаются на сайте.
 */
import { normalizeEdit } from "./texts/edit";
import { glavnaya } from "./texts/pages/home";
import type { PageDef, PageEdit, Value } from "./texts/types";

/** Старые зимние тексты по умолчанию (до 03.12): это не правка владельца, а «по сезону» */
const LEGACY_WINTER = new Set([
  "Зимние шины в Санкт-Петербурге — с монтажом в день покупки",
  "Зимние шины в наличии", "Все зимние шины →", "Популярные размеры зимних шин", "Зимние шины по диаметру",
  "Как выбрать зимние шины →",
  "В Петербурге зимой чаще каша и гололёд, чем глубокий снег. Для города подойдут и шипы, и «липучка»; если часто ездите за город или в Ленобласть — берите шипы.",
]);

interface OldBlock { id?: string; type?: string; visible?: boolean; title?: string; text?: string; items?: { title?: string; text?: string }[]; link?: { label?: string; href?: string } }

export function homeToEdit(input: unknown): PageEdit {
  const blocks = (Array.isArray(input) ? input : []) as OldBlock[];
  const texts: Record<string, Value> = {};
  const put = (key: string, v?: string) => { if (v && !LEGACY_WINTER.has(v)) texts[key] = v; };
  const seasonal = (key: string, v?: string) => { for (const s of ["neutral", "winter", "summer"]) put(`${key}_${s}`, v); };
  for (const b of blocks) {
    if (b.type === "hero") { seasonal("hero.h1", b.title); put("hero.lead", b.text); }
    if (b.type === "usp" && b.items) texts["usp.list"] = b.items.map((x) => ({ title: x.title ?? "", text: x.text ?? "" }));
    if (b.type === "hits") { seasonal("hits.h2", b.title); seasonal("hits.link", b.link?.label); }
    if (b.type === "sizes") { seasonal("sizes.h2", b.title); seasonal("sizes.h3", b.text); }
    if (b.type === "brands") put("brands.h2", b.title);
    if (b.type === "mount") { put("mount1.h2", b.title); put("mount1.text", b.text); }
    if (b.type === "advice") {
      put("advice.h3", b.title);
      seasonal("advice.text", b.text);
      if (b.link?.label && !LEGACY_WINTER.has(b.link.label)) { seasonal("advice.link", b.link.label); seasonal("advice.href", b.link.href); }
    }
  }
  const { edit, errors } = normalizeEdit(glavnaya as PageDef, {
    texts,
    order: blocks.map((b) => b.id),
    hidden: blocks.filter((b) => b.visible === false).map((b) => b.id),
    custom: blocks.filter((b) => b.type === "text").map((b) => ({ id: b.id, title: b.title, text: b.text, label: b.link?.label, href: b.link?.href })),
  });
  for (const key of Object.keys(errors)) delete edit.texts[key];
  return edit;
}
