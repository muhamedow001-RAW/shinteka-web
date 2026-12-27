import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { requireAdmin } from "@/lib/auth";
import { defOf } from "@/lib/texts/find";
import { fieldsOf, fitEdit } from "@/lib/texts/edit";
import { openPageFile, revOf } from "@/lib/texts/store";
import Editor from "./Editor";

export default async function TextsPage({ params }: { params: Promise<{ id: string[] }> }) {
  await requireAdmin();
  const def = await defOf((await params).id.map(decodeURIComponent).join("/"));
  if (!def) notFound();
  const f = await openPageFile(def.id);
  return (
    <>
      <p className="small"><Link href="/admin/teksty/">← Все страницы</Link></p>
      <h1>{def.name}</h1>
      <p className="small muted" style={{ marginBottom: 12 }}><a href={def.path} target="_blank" rel="noopener">Открыть на сайте ↗</a></p>
      {def.note && <p className="adm-note warn" style={{ marginBottom: 16 }}>{def.note}</p>}
      {f.broken && <p className="adm-note warn" role="alert" style={{ marginBottom: 16 }}>Файл с правками этой страницы повреждён, поэтому на сайте сейчас исходные тексты. Можно внести правки заново: при сохранении повреждённый файл останется рядом, из него ещё получится достать прежний текст.</p>}
      {/* статью переписали, пока её правили, — поля другие, редактор открывается заново с сохранённым текстом */}
      <Editor key={[def.id, ...fieldsOf(def).map((x) => x.key)].join()} def={def} edit={fitEdit(def, f.edit)} rev={revOf(f)} history={f.history} preview={def.id !== "zakaz"} />
    </>
  );
}
