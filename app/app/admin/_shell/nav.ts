import type { IconName } from "./icons";

/** Ключ счётчика новых событий в меню (читается из JSON-данных в app/admin/layout.tsx) */
export type BadgeKey = "orders" | "calls" | "leads" | "articles";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  badge?: BadgeKey;
  /** страница витрины, где видна правка («Посмотреть на сайте» в верхней панели) */
  site?: string;
  /** слова для поиска Ctrl+K */
  keywords?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

/** Меню админки: группы по смыслу. Добавить раздел — одна строка здесь. */
export const NAV: NavGroup[] = [
  {
    title: "Главное",
    items: [
      { href: "/admin/", label: "Сводка", icon: "dashboard", keywords: "дашборд метрики главная админки" },
      { href: "/admin/glavnaya/", label: "Главная страница", icon: "home", site: "/", keywords: "версия витрина сезон разделы плитки" },
      { href: "/admin/teksty/", label: "Страницы и тексты", icon: "article", keywords: "тексты правка заголовки описание кнопки вопросы контакты телефон блоки меню подвал шапка" },
    ],
  },
  {
    title: "Продажи и клиенты",
    items: [
      { href: "/admin/zakazy/", label: "Заказы", icon: "cart", badge: "orders", keywords: "заказ покупатель статус" },
      { href: "/admin/zvonki/", label: "Звонки", icon: "phone", badge: "calls", keywords: "перезвоните мне заявки звонок" },
      { href: "/admin/partnery/", label: "Заявки партнёров", icon: "handshake", badge: "leads", site: "/partneram/", keywords: "b2b партнёры опт лиды" },
    ],
  },
  {
    title: "Каталог и услуги",
    items: [
      { href: "/admin/brendy/", label: "Бренды и каталог", icon: "tire", site: "/brendy/", keywords: "бренды описания шины каталог" },
      { href: "/admin/ceny/", label: "Цены на услуги", icon: "tag", site: "/shinomontazh/ceny/", keywords: "шиномонтаж прайс диски хранение цены" },
      { href: "/admin/dostavka/", label: "Доставка", icon: "truck", site: "/dostavka/", keywords: "зоны тарифы доставка" },
      { href: "/admin/tochki/", label: "Точки и шиномонтажи", icon: "pin", site: "/tochki/", keywords: "адреса точки карта часы" },
    ],
  },
  {
    title: "Контент и бизнес",
    items: [
      { href: "/admin/stati/", label: "Статьи и SEO", icon: "search", badge: "articles", site: "/blog/", keywords: "статьи блог вопросы советы seo агент" },
      { href: "/admin/rekvizity/", label: "Реквизиты", icon: "building", site: "/politika/", keywords: "инн огрн ип оператор пд" },
    ],
  },
  {
    title: "Система",
    items: [
      { href: "/admin/integracii/", label: "Интеграции и обмен", icon: "plug", keywords: "метрика вебмастер колтрекинг счётчики tires sync обмен журнал боты telegram макс sms" },
      { href: "/admin/dostupy/", label: "Доступы", icon: "lock", keywords: "пароль сменить безопасность роли менеджеры вход" },
    ],
  },
];

export const NAV_ITEMS = NAV.flatMap((g) => g.items);

/** Раздел меню для адреса: самое длинное совпадение префикса (/admin/stati/x/ → «Статьи и SEO») */
export function navFor(pathname: string): NavItem | undefined {
  const p = pathname.endsWith("/") ? pathname : pathname + "/";
  return NAV_ITEMS.filter((i) => (i.href === "/admin/" ? p === "/admin/" : p.startsWith(i.href))).sort((a, b) => b.href.length - a.href.length)[0];
}
