/**
 * Блоки главной страницы: порядок, видимость и тексты правятся в админке (/admin/glavnaya/),
 * хранятся в data/home.json. Здесь — без доступа к файлам (типы, сид, проверка).
 */

export type BlockType = "hero" | "categories" | "usp" | "hits" | "sizes" | "brands" | "mount" | "advice" | "text";

export interface HomeLink { label: string; href: string }
export interface HomeItem { title: string; text: string }

export interface HomeBlock {
  id: string;
  type: BlockType;
  visible: boolean;
  title: string;
  text: string;
  items?: HomeItem[];
  link?: HomeLink;
}

/** Что у блока можно править (для админки) */
export const BLOCKS: Record<BlockType, { name: string; title: boolean; text: boolean; items?: boolean; link?: boolean; many?: boolean }> = {
  hero: { name: "Первый экран + подбор по размеру", title: true, text: true },
  categories: { name: "Плитки категорий", title: false, text: false },
  usp: { name: "Преимущества", title: false, text: false, items: true },
  hits: { name: "Товары в наличии", title: true, text: false, link: true },
  sizes: { name: "Популярные размеры", title: true, text: true },
  brands: { name: "Бренды (ряд со ссылками на страницы брендов)", title: true, text: false },
  mount: { name: "Шиномонтаж: цены и карта точек", title: true, text: true },
  advice: { name: "Совет мастера", title: true, text: true, link: true },
  text: { name: "Текст с кнопкой", title: true, text: true, link: true, many: true },
};

export const SEED_HOME: HomeBlock[] = [
  { id: "hero", type: "hero", visible: true, title: "Зимние шины в Санкт-Петербурге — с монтажом в день покупки", text: "Шины и монтаж в одном месте: ставим в день покупки на своих точках, оплата при получении." },
  { id: "categories", type: "categories", visible: true, title: "", text: "" },
  {
    id: "usp", type: "usp", visible: true, title: "", text: "",
    items: [
      { title: "Монтаж в день покупки", text: "На любой из наших точек" },
      { title: "Выдача и монтаж на каждой точке", text: "Своими шинами — та же цена" },
      { title: "Оплата при получении", text: "На точке или курьеру" },
      { title: "Доставка по СПб и Ленобласти", text: "Фиксированная цена по зоне" },
    ],
  },
  { id: "hits", type: "hits", visible: true, title: "Зимние шины в наличии", text: "", link: { label: "Все зимние шины →", href: "/shiny/zimnie/" } },
  { id: "sizes", type: "sizes", visible: true, title: "Популярные размеры зимних шин", text: "Зимние шины по диаметру" },
  { id: "brands", type: "brands", visible: true, title: "Бренды", text: "" },
  { id: "mount", type: "mount", visible: true, title: "Шиномонтаж на наших точках", text: "Полный шиномонтаж комплекта из 4 колёс. Со своими шинами — та же цена." },
  {
    id: "advice", type: "advice", visible: true, title: "Совет мастера",
    text: "В Петербурге зимой чаще каша и гололёд, чем глубокий снег. Для города подойдут и шипы, и «липучка»; если часто ездите за город или в Ленобласть — берите шипы.",
    link: { label: "Как выбрать зимние шины →", href: "/sovety/kak-vybrat-zimnie-shiny/" },
  },
];

const TYPES = Object.keys(BLOCKS) as BlockType[];
const cut = (s: unknown, n: number) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const cutText = (s: unknown, n: number) => String(s ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim().slice(0, n);
/** Только свои пути или https — без javascript: и прочего */
const safeHref = (h: unknown) => {
  const s = cut(h, 300);
  return /^\/(?!\/)[\w\-./?=&%#]*$/.test(s) || /^https:\/\/[\w.-]+(\/[\w\-./?=&%#]*)?$/.test(s) ? s : "";
};

/**
 * Проверка того, что пришло из админки. Встроенные блоки не теряются (если блока нет во входе — добавляем скрытым),
 * текстовых — до 10. Возвращает null, если вход не похож на список блоков.
 */
export function normalizeHome(input: unknown): HomeBlock[] | null {
  if (!Array.isArray(input) || input.length > 40) return null;
  const out: HomeBlock[] = [];
  const seen = new Set<string>();
  let texts = 0;
  for (const raw of input) {
    if (!raw || typeof raw !== "object") return null;
    const r = raw as Record<string, unknown>;
    const type = r.type as BlockType;
    if (!TYPES.includes(type)) return null;
    const meta = BLOCKS[type];
    let id = cut(r.id, 20);
    if (meta.many) {
      if (++texts > 10) continue;
      if (!/^t\d{1,6}$/.test(id)) id = `t${texts}`;
    } else id = type;
    if (seen.has(id)) continue;
    seen.add(id);
    const b: HomeBlock = { id, type, visible: r.visible !== false, title: meta.title ? cut(r.title, 160) : "", text: meta.text ? cutText(r.text, 1200) : "" };
    if (meta.items) {
      const items = Array.isArray(r.items) ? r.items : [];
      b.items = items.slice(0, 8).map((x) => ({ title: cut((x as HomeItem)?.title, 80), text: cut((x as HomeItem)?.text, 160) })).filter((x) => x.title);
    }
    if (meta.link) {
      const l = (r.link ?? {}) as HomeLink;
      const href = safeHref(l.href);
      const label = cut(l.label, 60);
      if (href && label) b.link = { label, href };
    }
    out.push(b);
  }
  for (const s of SEED_HOME) if (!seen.has(s.id)) out.push({ ...s, visible: false });
  return out;
}
