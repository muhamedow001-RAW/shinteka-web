import type { Metadata } from "next";
import { Golos_Text } from "next/font/google";
import "./globals.css";
import "./layout.css";
import "./components.css";
import Header from "@/components/Header";
import SectionsBar from "@/components/SectionsBar";
import Footer from "@/components/Footer";
import CallbackRoot from "@/components/CallbackRoot";
import TabBar from "@/components/TabBar";
import { CartProvider } from "@/components/cart";
import { SITE } from "@/lib/site";
import Analytics from "@/components/Analytics";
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

const orgLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/brand/logo-512.png`,
  telephone: SITE.phone,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const integrations = await getIntegrations();
  return (
    <html lang="ru" className={golos.variable}>
      <body>
        <CartProvider>
          <a href="#main" className="sr-only">К содержимому</a>
          <Header />
          <SectionsBar />
          <main id="main">{children}</main>
          <Footer />
          <TabBar phoneHref={SITE.phoneHref} />
        </CartProvider>
        <CallbackRoot />
        <Analytics cfg={integrations} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }} />
      </body>
    </html>
  );
}
