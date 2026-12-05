import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { SITEMAP_IDS } from "./sitemap";

// иконки, превью и статика Next идут с параметром «?…» — разрешаем явно: длинное правило Allow сильнее «/*?»
const ALLOW = ["/", "/*?page=", "/_next/", "/favicon.ico", "/icon.svg", "/apple-icon.png", "/opengraph-image.png", "/brand/"];
const DISALLOW = ["/korzina", "/zakaz", "/oformlenie", "/zapis", "/admin", "/api", "/poisk", "/*?sort=", "/*?"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Яндекс: Clean-param склеивает URL с сортировкой и UTM-метками с чистым адресом
      { userAgent: "Yandex", allow: ALLOW, disallow: DISALLOW, other: { "Clean-param": "sort&utm_source&utm_medium&utm_campaign&utm_content&utm_term /" } },
      { userAgent: "*", allow: ALLOW, disallow: DISALLOW },
    ],
    sitemap: SITEMAP_IDS.map((id) => `${SITE.url}/sitemap/${id}.xml`),
  };
}
