import SiteChrome from "@/components/SiteChrome";

// Витрина: всё, кроме /admin/ и /api/. Админка живёт в своём макете (app/admin/layout.tsx) — без шапки сайта и счётчиков.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteChrome>{children}</SiteChrome>;
}
