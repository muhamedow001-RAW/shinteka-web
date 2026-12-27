import type { NextConfig } from "next";
import { INTEGRATION_HOSTS as IH } from "./lib/integrations";

const isDev = process.env.NODE_ENV === "development";

// CSP без nonce: страницы остаются статическими, поэтому 'unsafe-inline' для скриптов (инлайн-скрипты Next и JSON-LD).
// 'unsafe-eval' — только в dev (React восстанавливает стеки ошибок через eval; см. docs/01-app/02-guides/content-security-policy.md).
// Яндекс Карты (API 2.1) и Метрика — домены ниже; blob: в style-src нужен режиму карт с параметром csp=true.
// Фото шин отдаём сами (/foto/…, lib/photos.ts), чужие хосты в политике не нужны.

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://api-maps.yandex.ru https://*.api-maps.yandex.ru https://yastatic.net https://*.yandex.ru ${IH.script.join(" ")}`,
  "style-src 'self' 'unsafe-inline' blob: https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  `img-src 'self' data: blob: https://*.yandex.ru https://*.yandex.net https://*.maps.yandex.net https://yastatic.net ${IH.img.join(" ")}`,
  `connect-src 'self' https://*.yandex.ru https://*.yandex.net ${IH.connect.join(" ")}${isDev ? " ws: wss:" : ""}`,
  `frame-src 'self' https://*.yandex.ru ${IH.frame.join(" ")}`,
  // Вебвизор Метрики показывает сайт во фрейме своих доменов; у админки своё значение — adminCsp ниже
  "frame-ancestors 'self' https://metrika.yandex.ru https://metrika.yandex.by https://metrica.yandex.com https://webvisor.com https://*.webvisor.com",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");
// Next оставляет для пути один заголовок с этим именем — последний, поэтому у админки политика полная, а не только запрет фрейма
const adminCsp = csp.replace(/frame-ancestors [^;]+/, "frame-ancestors 'none'");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  // с true сборка падала: страницы читают JSON-файлы/params вне Suspense (решение тимлида)
  cacheComponents: false,
  // e2e собирает сайт в свою папку (NEXT_DIST_DIR=.next-e2e) — рабочая сборка владельца (ярлык, порт 3000) не перезаписывается тестовой с адресом localhost
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // Роботам — title/description/canonical сразу в <head>, без потоковой отдачи метаданных.
  // По умолчанию Next стримит их Googlebot-у, и под нагрузкой они уезжали в <body> (аудит 05.12).
  // Список заменяет стандартный, поэтому здесь и превью соцсетей и мессенджеров.
  htmlLimitedBots: /bot|crawl|spider|slurp|yandex|google|bing|mail\.ru|facebookexternalhit|vkshare|telegram|whatsapp|viber|skype|slack|discord|pinterest|embedly|preview|lighthouse|pagespeed|chatgpt|perplexity|claude|openai|gigachat|sber/i,
  trailingSlash: true, // все внутренние ссылки со слэшем: /shiny/zimnie/
  images: {
    // SVG из /public next/image отдаёт как есть (unoptimized автоматически для .svg); dangerouslyAllowSVG не включаем
    qualities: [75],
    // только папки с картинками: иначе по чужому запросу сайт ходил бы сам к себе на любой адрес
    localPatterns: ["/foto/**", "/img/**", "/media/**", "/brand/**", "/brands/**"].map((pathname) => ({ pathname })),
    // сжатие и AVIF/WebP через /_next/image — только для своих файлов
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 7 * 24 * 3600,
    // без предела кеш фото занимает до половины свободного диска сервера; перед сайтом есть ещё кеш nginx (deploy/)
    maximumDiskCacheSize: 500_000_000,
  },
  // объединённые статьи (23.12): два материала отвечали на один запрос и мешали друг другу в поиске
  async redirects() {
    return [
      { source: "/sovety/kogda-pereobuvatsya-v-spb/", destination: "/voprosy/kogda-menyat-shiny-na-zimnie-spb/", permanent: true },
      { source: "/blog/zima-v-lenoblasti/", destination: "/blog/shiny-dlya-dachi-i-trassy/", permanent: true },
    ];
  },
  // /sitemap.xml занят самим Next (app/sitemap.ts с несколькими картами) — общий список карт отдаём под привычным адресом
  async rewrites() {
    return { beforeFiles: [{ source: "/sitemap.xml", destination: "/sitemap-index.xml" }], afterFiles: [], fallback: [] };
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/fonts/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }, // новый шрифт — новое имя файла
      // страница заказа: личная ссылка не уходит в Referer и в индекс
      { source: "/zakaz/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      // админку во фрейм нельзя никому
      // предпросмотр правок: только внутри админки, без индекса и кеша
      { source: "/prosmotr/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
      { source: "/admin/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "Content-Security-Policy", value: adminCsp }] },
    ];
  },
};

export default nextConfig;
