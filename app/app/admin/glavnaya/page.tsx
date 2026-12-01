import { requireAdmin } from "@/lib/auth";
import { getHome } from "@/lib/store";
import HomeEditor from "./HomeEditor";

export default async function AdminHome() {
  await requireAdmin();
  const blocks = await getHome();
  return (
    <>
      <h1>Главная: блоки</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Порядок — стрелками, скрыть блок — снять галочку, тексты — «Изменить». Товары, размеры и цены в блоках подставляются сами из каталога и прайса.</p>
      <HomeEditor initial={blocks} />
    </>
  );
}
