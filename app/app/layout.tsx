import type { Metadata } from "next";
import { preload } from "react-dom";
import "./fonts.css";
import "./globals.css";
import "./layout.css";
import "./components.css";
import { SITE } from "@/lib/site";
import { getIntegrations } from "@/lib/store";

// latin-ext — в нём «₽» (U+20BD): без предзагрузки файл приходит последним и вызывает лишнюю перекладку страницы
const FONTS = ["cyrillic", "latin", "latin-ext"].map((x) => `/fonts/golos-${x}.woff2`);

const baseMeta: Metadata = {
  metadataBase: new URL(SITE.url),
  // как у лидеров выдачи СПб: «название — интернет-магазин шин в Санкт-Петербурге» + чем отличаемся (разбор 07.12)
  title: { default: "Шинтека — интернет-магазин шин в Санкт-Петербурге с шиномонтажом", template: "%s | Шинтека" },
  description: "Зимние и летние шины в Санкт-Петербурге и Ленобласти: монтаж в день покупки на трёх своих точках, оплата при получении, доставка по СПб и Ленобласти.",
  openGraph: { siteName: "Шинтека", locale: "ru_RU", type: "website" },
  twitter: { card: "summary_large_image", images: ["/opengraph-image.png"] },
};

/** Коды подтверждения Яндекс Вебмастера и Google Search Console — из админки «Интеграции» */
export async function generateMetadata(): Promise<Metadata> {
  const i = await getIntegrations();
  return {
    ...baseMeta,
    verification: {
      ...(i.yandexVerification ? { yandex: i.yandexVerification } : {}),
      ...(i.googleVerification ? { google: i.googleVerification } : {}),
    },
  };
}

/** Общий корень: html, шрифт, стили. Витрина — app/(site)/layout.tsx, админка — app/admin/layout.tsx. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  for (const f of FONTS) preload(f, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
