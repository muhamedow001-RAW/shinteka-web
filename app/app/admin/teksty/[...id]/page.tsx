import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { requireAdmin } from "@/lib/auth";
import { defOf } from "@/lib/texts/find";
import { readPageFile, revOf } from "@/lib/texts/store";
import Editor from "./Editor";

export default async function TextsPage({ params }: { params: Promise<{ id: string[] }> }) {
  await requireAdmin();
  const def = await defOf((await params).id.map(decodeURIComponent).join("/"));
  if (!def) notFound();
  const f = await readPageFile(def.id);
  return (
    <>
      <p className="small"><Link href="/admin/teksty/">← Все страницы</Link></p>
      <h1>{def.name}</h1>
      <p className="small muted" style={{ marginBottom: 12 }}><a href={def.path} target="_blank" rel="noopener">Открыть на сайте ↗</a></p>
      {def.note && <p className="adm-note warn" style={{ marginBottom: 16 }}>{def.note}</p>}
      <Editor key={def.id} def={def} edit={f.edit} rev={revOf(f)} history={f.history} preview={def.id !== "zakaz"} />
    </>
  );
}
