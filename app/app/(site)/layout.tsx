import SiteChrome from "@/components/SiteChrome";

// порядок плиток разделов зависит от месяца (lib/sections.ts) — статические страницы пересобираются не реже раза в час
export const revalidate = 3600;

// Витрина: всё, кроме /admin/ и /api/. Админка живёт в своём макете (app/admin/layout.tsx) — без шапки сайта и счётчиков.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteChrome>{children}</SiteChrome>;
}
