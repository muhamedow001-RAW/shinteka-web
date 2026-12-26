"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Выбор размера модели на ПК: сразу в карточку шины с ценой и наличием */
export default function SizeGo({ options }: { options: { slug: string; label: string }[] }) {
  const router = useRouter();
  const [slug, setSlug] = useState(options[0]?.slug ?? "");
  return (
    <form className="size-go" onSubmit={(e) => { e.preventDefault(); router.push(`/shina/${slug}/`); }}>
      <label className="sr-only" htmlFor="size-go">Размер</label>
      <select id="size-go" value={slug} onChange={(e) => setSlug(e.target.value)}>{options.map((o) => <option key={o.slug} value={o.slug}>{o.label}</option>)}</select>
      <button className="btn btn-primary" type="submit">Показать цену и наличие</button>
    </form>
  );
}
