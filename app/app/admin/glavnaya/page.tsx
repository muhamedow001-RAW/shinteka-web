import { requireAdmin } from "@/lib/auth";
import { getSeasonMode, getSections } from "@/lib/store";
import { periodFor } from "@/lib/sections";
import SectionsForm from "./SectionsForm";
import SeasonForm from "./SeasonForm";
import Link from "@/components/Link";
import Versions from "../_shell/Versions";
import { stamp } from "../_shell/stamp";

export default async function AdminHome() {
  await requireAdmin();
  const [mode, sections] = await Promise.all([getSeasonMode(), getSections()]);
  return (
    <>
      <h1>Главная: версия сайта, разделы и сезон</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Тексты, порядок и скрытие блоков главной — в разделе <Link href="/admin/teksty/glavnaya/">«Страницы и тексты»</Link>.</p>
      <SectionsForm key={stamp(sections)} initial={sections} period={periodFor(new Date()).name} />
      <SeasonForm key={mode} mode={mode} />
      <Versions file="season.json" title="Версии настройки сезона" />
      <Versions file="sections.json" title="Версии: версия сайта и разделы" />
    </>
  );
}
