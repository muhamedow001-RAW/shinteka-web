/**
 * Интеграции (админка «Интеграции»): счётчики, подтверждение прав в Вебмастерах, колтрекинг.
 * Владелец вводит только ID — код счётчиков собираем сами, чужой HTML на сайт не вставляем.
 * Колтрекинг: ссылка на скрипт из кабинета сервиса, только с доменов из списка ниже (они же — в CSP).
 */

export interface Integrations {
  /** Яндекс Метрика: номер счётчика */
  metrikaId: string;
  /** Вебвизор в Метрике */
  webvisor: boolean;
  /** Google Analytics 4: G-XXXXXXX */
  ga4Id: string;
  /** Пиксель VK Рекламы (Top@Mail.ru): номер */
  vkPixelId: string;
  /** meta yandex-verification / google-site-verification */
  yandexVerification: string;
  googleVerification: string;
  /** колтрекинг / обратный звонок: сервис и ссылка на его скрипт */
  callProvider: CallProviderId | "";
  callScriptUrl: string;
  /** свои карточки и сообщества (Яндекс Карты, 2ГИС, VK…): ссылки в подвале и sameAs в разметке */
  profiles: string[];
}

/** Площадки, ссылки на которые можно показать на сайте (чужой адрес в подвал не вставить) */
export const PROFILE_HOSTS: Record<string, string> = {
  "yandex.ru": "Яндекс Карты", "2gis.ru": "2ГИС", "go.2gis.com": "2ГИС", "vk.com": "ВКонтакте", "vk.ru": "ВКонтакте", "t.me": "Telegram", "max.ru": "Макс", "dzen.ru": "Дзен",
  "rutube.ru": "Rutube", "avito.ru": "Авито", "zoon.ru": "Zoon", "yell.ru": "Yell", "flamp.ru": "Flamp", "maps.app.goo.gl": "Google Карты",
};
/** Название площадки по ссылке; не из списка, не https — null */
export function profileName(url: string): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  const host = Object.keys(PROFILE_HOSTS).find((h) => u.hostname === h || u.hostname.endsWith("." + h));
  return host ? PROFILE_HOSTS[host] : null;
}

export type CallProviderId = "calltouch" | "uis" | "callibri" | "mango" | "roistat" | "envybox";

/** Популярные в РФ сервисы: подмена номера на сайте (колтрекинг), виджеты обратного звонка, запись звонков */
export const CALL_PROVIDERS: Record<CallProviderId, { name: string; hosts: string[]; what: string }> = {
  calltouch: { name: "Calltouch", hosts: ["calltouch.ru"], what: "колтрекинг, обратный звонок, сквозная аналитика" },
  uis: { name: "UIS / CoMagic", hosts: ["uiscom.ru", "comagic.ru"], what: "виртуальная АТС, колтрекинг, чат" },
  callibri: { name: "Callibri", hosts: ["callibri.ru"], what: "колтрекинг, обратный звонок, мультичат" },
  mango: { name: "Mango Office", hosts: ["mango-office.ru"], what: "виртуальная АТС, колтрекинг, виджет звонка" },
  roistat: { name: "Roistat", hosts: ["roistat.com"], what: "сквозная аналитика, колтрекинг" },
  envybox: { name: "Envybox", hosts: ["envybox.io"], what: "обратный звонок, квизы, чат" },
};

export const EMPTY_INTEGRATIONS: Integrations = {
  metrikaId: "", webvisor: true, ga4Id: "", vkPixelId: "", yandexVerification: "", googleVerification: "", callProvider: "", callScriptUrl: "", profiles: [],
};

/** Домены всех сервисов — для CSP (script/connect/img/frame) */
export const INTEGRATION_HOSTS = {
  script: ["https://mc.yandex.ru", "https://www.googletagmanager.com", "https://top-fwz1.mail.ru", ...Object.values(CALL_PROVIDERS).flatMap((p) => p.hosts.flatMap((h) => [`https://${h}`, `https://*.${h}`]))],
  connect: ["https://mc.yandex.ru", "https://*.google-analytics.com", "https://*.analytics.google.com", "https://www.googletagmanager.com", "https://top-fwz1.mail.ru", ...Object.values(CALL_PROVIDERS).flatMap((p) => p.hosts.flatMap((h) => [`https://${h}`, `https://*.${h}`]))],
  img: ["https://mc.yandex.ru", "https://*.google-analytics.com", "https://www.googletagmanager.com", "https://top-fwz1.mail.ru", ...Object.values(CALL_PROVIDERS).flatMap((p) => p.hosts.map((h) => `https://*.${h}`))],
  frame: ["https://mc.yandex.ru", "https://mc.yandex.com", ...Object.values(CALL_PROVIDERS).flatMap((p) => p.hosts.map((h) => `https://*.${h}`))],
};

const s = (v: unknown, n = 200) => String(v ?? "").trim().slice(0, n);

/** Ссылка на скрипт: https, хост — у выбранного сервиса (или его поддомен) */
export function callScriptOk(provider: string, url: string): boolean {
  const p = CALL_PROVIDERS[provider as CallProviderId];
  if (!p) return false;
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password) return false;
  return p.hosts.some((h) => u.hostname === h || u.hostname.endsWith("." + h));
}

export type IntegrationErrors = Partial<Record<keyof Integrations, string>>;

/** Проверка формы. Пустое поле — интеграция выключена. */
export function normalizeIntegrations(input: Record<string, unknown>): { data: Integrations; errors: IntegrationErrors } {
  const e: IntegrationErrors = {};
  const d: Integrations = {
    metrikaId: s(input.metrikaId, 12),
    webvisor: input.webvisor === true || input.webvisor === "on",
    ga4Id: s(input.ga4Id, 20).toUpperCase(),
    vkPixelId: s(input.vkPixelId, 12),
    yandexVerification: s(input.yandexVerification, 64),
    googleVerification: s(input.googleVerification, 64),
    callProvider: (s(input.callProvider, 20) in CALL_PROVIDERS ? s(input.callProvider, 20) : "") as Integrations["callProvider"],
    callScriptUrl: s(input.callScriptUrl, 300),
    profiles: [...new Set(s(Array.isArray(input.profiles) ? input.profiles.join("\n") : input.profiles, 4000).split(/\s+/).filter(Boolean))].slice(0, 20),
  };
  if (d.metrikaId && !/^\d{5,12}$/.test(d.metrikaId)) e.metrikaId = "Номер счётчика — только цифры (5–12)";
  if (d.ga4Id && !/^G-[A-Z0-9]{4,15}$/.test(d.ga4Id)) e.ga4Id = "Формат G-XXXXXXX";
  if (d.vkPixelId && !/^\d{5,12}$/.test(d.vkPixelId)) e.vkPixelId = "Номер пикселя — только цифры";
  if (d.yandexVerification && !/^[\w-]{8,64}$/.test(d.yandexVerification)) e.yandexVerification = "Только код из content=\"…\", без тега";
  if (d.googleVerification && !/^[\w-]{8,64}$/.test(d.googleVerification)) e.googleVerification = "Только код из content=\"…\", без тега";
  if (d.callScriptUrl && !d.callProvider) e.callProvider = "Выберите сервис";
  if (d.callProvider && d.callScriptUrl && !callScriptOk(d.callProvider, d.callScriptUrl)) e.callScriptUrl = `Нужна ссылка https с домена ${CALL_PROVIDERS[d.callProvider].hosts.join(" / ")}`;
  const bad = d.profiles.filter((x) => !profileName(x));
  if (bad.length) e.profiles = `Не подходит: ${bad[0].slice(0, 60)}. Нужна ссылка https:// на карточку: ${[...new Set(Object.values(PROFILE_HOSTS))].join(", ")}`;
  return { data: d, errors: e };
}
