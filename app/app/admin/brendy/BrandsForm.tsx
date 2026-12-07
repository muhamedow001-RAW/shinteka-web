"use client";
import { useState, useTransition } from "react";
import type { BrandTexts } from "@/lib/brands";
import { saveBrands } from "./actions";

export default function BrandsForm({ brands, initial }: { brands: { slug: string; name: string; models: number }[]; initial: BrandTexts }) {
  const [t, setT] = useState<BrandTexts>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (slug: string, k: "tagline" | "about", v: string) => setT((x) => ({ ...x, [slug]: { tagline: x[slug]?.tagline ?? "", about: x[slug]?.about ?? "", [k]: v } }));
  return (
    <div className="stack">
      {brands.map((b) => (
        <details key={b.slug} id={`brand-${b.slug}`} className="hb" open={!!t[b.slug]?.about}>
          <summary className="hb-head"><b>{b.name}</b><span className="small muted">{b.models} моделей · {t[b.slug]?.about ? "описание есть" : "без описания"}</span><a className="small" href={`/shiny/${b.slug}/`} target="_blank" rel="noopener">страница ↗</a></summary>
          <div className="adm-form hb-body">
            <label className="field full">Строка под заголовком<input value={t[b.slug]?.tagline ?? ""} maxLength={160} onChange={(e) => set(b.slug, "tagline", e.target.value)} /></label>
            <label className="field full">Описание (абзацы — через пустую строку)<textarea rows={6} value={t[b.slug]?.about ?? ""} maxLength={3000} onChange={(e) => set(b.slug, "about", e.target.value)} /></label>
          </div>
        </details>
      ))}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={pending} onClick={() => start(async () => setMsg(await saveBrands(t)))}>{pending ? "Сохраняем…" : "Сохранить"}</button>
        {msg && <span role="status" className={msg.ok ? "" : "err-text"}>{msg.message}</span>}
      </div>
    </div>
  );
}
