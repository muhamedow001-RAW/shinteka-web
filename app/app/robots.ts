import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { SITEMAP_IDS } from "./sitemap";

const DISALLOW = ["/korzina", "/zakaz", "/oformlenie", "/zapis", "/admin", "/api", "/poisk", "/*?sort=", "/*?"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Яндекс: Clean-param склеивает URL с сортировкой и UTM-метками с чистым адресом
      { userAgent: "Yandex", allow: "/", disallow: DISALLOW, other: { "Clean-param": "sort&utm_source&utm_medium&utm_campaign&utm_content&utm_term /" } },
      { userAgent: "*", allow: "/", disallow: DISALLOW },
    ],
    sitemap: SITEMAP_IDS.map((id) => `${SITE.url}/sitemap/${id}.xml`),
  };
}
