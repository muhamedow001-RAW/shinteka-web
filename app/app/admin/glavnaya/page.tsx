import { requireAdmin } from "@/lib/auth";
import { getHome, getSeasonMode, getSections } from "@/lib/store";
import { periodFor } from "@/lib/sections";
import SectionsForm from "./SectionsForm";
import SeasonForm from "./SeasonForm";
import HomeEditor from "./HomeEditor";
import Versions from "../_shell/Versions";
import { stamp } from "../_shell/stamp";

export default async function AdminHome() {
  await requireAdmin();
  const [blocks, mode, sections] = await Promise.all([getHome(), getSeasonMode(), getSections()]);
  return (
    <>
      <h1>Главная: версия сайта, разделы и блоки</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Порядок — стрелками, скрыть блок — снять галочку, тексты — «Изменить». Товары, размеры и цены в блоках подставляются сами из каталога и прайса.</p>
      <SectionsForm key={stamp(sections)} initial={sections} period={periodFor(new Date()).name} />
      <SeasonForm key={mode} mode={mode} />
      <HomeEditor key={stamp(blocks)} initial={blocks} />
      <Versions file="home.json" title="Версии блоков главной" />
      <Versions file="season.json" title="Версии настройки сезона" />
      <Versions file="sections.json" title="Версии: версия сайта и разделы" />
    </>
  );
}
