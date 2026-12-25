import type { Metadata } from "next";
import { og } from "@/lib/seo";
import Link from "@/components/Link";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { SITE } from "@/lib/site";
import { catalog } from "@/lib/catalog";
import { DEFAULT_A, DEFAULT_B, defaultRim, parseRim, parseSize, type CatalogSize } from "@/lib/tirecalc";
import Calculator from "./Calculator";

type Props = { searchParams: Promise<{ a?: string; b?: string; rim?: string; ra?: string; rb?: string }> };

/** Размеры каталога с ценой «от» и числом моделей — для «Альтернативных размеров» */
function catalogSizes(): CatalogSize[] {
  const m = new Map<string, CatalogSize & { set: Set<string> }>();
  for (const t of catalog()) {
    const key = `${t.width}-${t.profile}-${t.diameter}`;
    const x = m.get(key) ?? { width: t.width, profile: t.profile, diameter: t.diameter, min: t.price, models: 0, set: new Set<string>() };
    x.min = Math.min(x.min, t.price);
    x.set.add(`${t.brand} ${t.model}`);
    x.models = x.set.size;
    m.set(key, x);
  }
  return [...m.values()].map((x) => ({ width: x.width, profile: x.profile, diameter: x.diameter, min: x.min, models: x.models }));
}

const TITLE = "Шинный калькулятор — сравнить размеры шин онлайн";
const DESC = "Сравните два размера шин: диаметр, клиренс, спидометр, посадка на диск и вылет ET, альтернативные размеры в наличии. Метрический и американский формат.";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = await searchParams;
  return {
    title: TITLE,
    description: DESC,
    alternates: { canonical: "/sovety/kalkulyator-shin/" }, openGraph: og("/sovety/kalkulyator-shin/"),
    // ссылки с размерами в ?a=&b= — дубли одной страницы
    ...(q.a || q.b || q.rim ? { robots: { index: false, follow: true } } : {}),
  };
}

const FAQ = [
  ["Насколько можно менять диаметр колеса?", "Разница наружного диаметра до 1,5% — оптимально, до 3% — допустима, если шина не задевает арки и подвеску. Больше 3% — ошибки спидометра, ABS и ESP."],
  ["Почему спидометр врёт с другим размером?", "Спидометр считает обороты колеса. Колесо больше проходит за оборот больше пути — реальная скорость выше показаний, меньше — ниже."],
  ["Какая ширина диска нужна?", "Обычно 70–85% ширины шины. Калькулятор показывает этот диапазон в дюймах; точное значение — в таблице производителя шины."],
];

export default async function TireCalcPage({ searchParams }: Props) {
  const q = await searchParams;
  const a = parseSize(q.a) ?? DEFAULT_A;
  const b = parseSize(q.b) ?? DEFAULT_B;
  const rims = q.rim === "1" ? { on: true, a: parseRim(q.ra) ?? defaultRim(a), b: parseRim(q.rb) ?? defaultRim(b) } : null;
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Советы", href: "/sovety/" }, { name: "Шинный калькулятор" }]} />
      <section className="section-tight">
        <h1>Шинный калькулятор</h1>
        <p className="lead">Выберите штатный и новый размер — покажем разницу в диаметре, клиренсе и показаниях спидометра, посадку на диск и размеры-замены из наличия. Допуск по диаметру — до 3%.</p>
        <Calculator initialA={a} initialB={b} initialRims={rims} catalog={catalogSizes()} />
      </section>
      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q2, ans]) => <details key={q2} className="faq"><summary>{q2}</summary><p>{ans}</p></details>)}
        <p className="small muted" style={{ marginTop: 16 }}>Расчёт по номинальным размерам; реальные шины отличаются на 1–2%. Сомневаетесь — <Link href="/kontakty/">спросите мастера</Link>.</p>
      </section>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "Шинный калькулятор",
        url: `${SITE.url}/sovety/kalkulyator-shin/`,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: 0, priceCurrency: "RUB" },
        inLanguage: "ru",
      }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q2, ans]) => ({ "@type": "Question", name: q2, acceptedAnswer: { "@type": "Answer", text: ans } })) }} />
    </div>
  );
}
