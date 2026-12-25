import type { Metadata } from "next";
import Link from "@/components/Link";
import CallButton from "@/components/CallButton";
import CallbackButton from "@/components/CallbackButton";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { filterPath, MIN_LANDING, rub, SEASON_NAME, sizesList } from "@/lib/catalog";
import { similarModels, type SeenModel } from "@/lib/models-seen";
import { ruModelName } from "@/lib/ru-names";
import { fitDesc, fitTitle, og } from "@/lib/seo";

// Модель была в каталоге, сейчас её нет: страница остаётся (адрес в поиске и ссылки из статей), честно говорит «нет в наличии»
// и ведёт к покупке — размеры, которые есть у других моделей, и похожие модели. Без «под заказ» и сроков поступления.

const pathOf = (m: { brandSlug: string; slug: string }) => `/shiny/${m.brandSlug}/${m.slug}/`;
const kindOf = (m: { season: SeenModel["season"]; studded: boolean | null }) =>
  m.season !== "winter" ? `${SEASON_NAME[m.season].many.toLowerCase()} шины` : m.studded === true ? "зимние шипованные шины" : m.studded === false ? "зимние нешипованные шины (липучка)" : "зимние шины";

export function goneMetadata(m: SeenModel): Metadata {
  const path = pathOf(m);
  return {
    title: fitTitle(`Шины ${m.name} — наличие в СПб и похожие модели`),
    description: fitDesc(`${m.name}: ${kindOf(m)}. Сейчас нет в наличии, ассортимент обновляется каждую неделю. Размеры модели и похожие шины в наличии с ценами.`),
    alternates: { canonical: path },
    openGraph: og(path),
    robots: m.count < MIN_LANDING ? { index: false, follow: true } : undefined,
  };
}

export default function GoneModelView({ m }: { m: SeenModel }) {
  const similar = similarModels(m);
  const inStock = new Set(sizesList().map((s) => s.slug));
  const sizes = m.sizes.map((label) => {
    const x = label.match(/^(\d+)\/(\d+) R(\d+)/);
    const live = x && inStock.has(`${x[1]}-${x[2]}-r${x[3]}`);
    return { label, href: live ? filterPath({ width: +x[1], profile: +x[2], diameter: +x[3] }) : null };
  });
  const kind = kindOf(m);
  const ru = ruModelName(m.brandSlug, m.line);
  const FAQ: [string, string][] = [
    [`Есть ли ${m.name} в наличии?`, `Сейчас нет. Ассортимент обновляется каждую неделю, поэтому наличие можно уточнить по телефону или оставить заявку на звонок.`],
    ...(m.season === "winter" && m.studded !== null ? [[`${m.name} — шипованная или нет?`, m.studded ? "Шипованная: все размеры этой модели в нашем каталоге были с шипами." : "Нешипованная (липучка): все размеры этой модели в нашем каталоге были без шипов."] as [string, string]] : []),
    ...(similar.length ? [[`Чем заменить ${m.name}?`, `Из похожих моделей в наличии: ${similar.slice(0, 3).map((x) => `${x.name} — от ${rub(x.min)}`).join(", ")}. Размер, индексы нагрузки и скорости должны подходить вашему автомобилю.`] as [string, string]] : []),
  ];
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: m.brand, href: filterPath({ brand: m.brandSlug }) }, { name: m.line }]} />
      <section className="section-tight">
        <h1>Шины {m.name}</h1>
        <p className="lead">{ru ? `${ru} — ${kind}` : kind[0].toUpperCase() + kind.slice(1)}.{m.hasSuv ? " Есть версия SUV для кроссоверов." : ""} Сейчас нет в наличии — ассортимент обновляется каждую неделю.</p>
        <div className="row" style={{ alignItems: "center", marginTop: 16 }}>
          <Link className="btn btn-primary" href={filterPath({ season: m.season })}>{SEASON_NAME[m.season].many} шины в наличии</Link>
          <CallButton variant="link" label="Уточнить наличие" />
          <CallbackButton label="Перезвоните мне" />
        </div>
      </section>

      {similar.length > 0 && (
        <section className="section-tight">
          <h2>Чем заменить {m.name}</h2>
          <div className="brand-models">
            {similar.map((x) => (
              <Link key={pathOf(x)} href={pathOf(x)} className="brand-model">
                <b>{x.name}</b>
                <span className="small muted">{kindOf(x)}</span>
                <span className="num">от {rub(x.min)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section-tight">
        <h2>Размеры {m.name}</h2>
        <p className="small muted">Размеры, в которых модель была у нас. По ссылке — другие шины этого размера в наличии.</p>
        <div className="row">{sizes.map((s) => (s.href ? <Link key={s.label} className="chip" href={s.href}>{s.label}</Link> : <span key={s.label} className="small muted">{s.label}</span>))}</div>
      </section>

      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </div>
  );
}
