import type { Metadata } from "next";
import { Golos_Text } from "next/font/google";
import "./globals.css";
import "./layout.css";
import "./components.css";
import { SITE } from "@/lib/site";
import { getIntegrations } from "@/lib/store";

// latin-ext — в нём «₽» (U+20BD): без предзагрузки файл приходит последним и вызывает лишнюю перекладку страницы
const golos = Golos_Text({ subsets: ["latin", "latin-ext", "cyrillic"], weight: ["400", "500", "600", "700"], variable: "--font-golos", display: "swap" });

const baseMeta: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "Шинтека — шины и шиномонтаж в Санкт-Петербурге", template: "%s | Шинтека" },
  description: "Интернет-магазин шин в СПб и Ленобласти: шиномонтаж в день покупки на своих точках, оплата при получении, доставка по СПб и Ленобласти.",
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
  return (
    <html lang="ru" className={golos.variable}>
      <body>{children}</body>
    </html>
  );
}
