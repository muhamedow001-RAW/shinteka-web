import type { Metadata } from "next";
import "./globals.css";
import "./layout.css";
import "./components.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import TabBar from "@/components/TabBar";
import { CartProvider } from "@/components/cart";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "Шинтека — шины и шиномонтаж в Санкт-Петербурге", template: "%s | Шинтека" },
  description: "Интернет-магазин шин в СПб и Ленобласти: шиномонтаж в день покупки на своих точках, оплата при получении, доставка, запись на шиномонтаж онлайн.",
  icons: { icon: "/brand/icon.svg" },
  openGraph: { siteName: "Шинтека", locale: "ru_RU", type: "website" },
};

const orgLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/brand/icon.svg`,
  telephone: SITE.phone,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <CartProvider>
          <a href="#main" className="sr-only">К содержимому</a>
          <Header />
          <main id="main">{children}</main>
          <Footer />
          <TabBar phoneHref={SITE.phoneHref} />
        </CartProvider>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }} />
      </body>
    </html>
  );
}
