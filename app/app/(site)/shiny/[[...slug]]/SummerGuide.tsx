import type { ReactNode } from "react";
import Link from "@/components/Link";
import JsonLd from "@/components/JsonLd";
import { applyFilter, filterPath, rub, type Filter } from "@/lib/catalog";
import { setFull, type Prices } from "@/lib/prices";

/** Летние размеры, которые чаще ищут в СПб и ЛО (Вордстат и подсказки Яндекса, 23.12.2026) */
const SIZES: { d: number; list: [number, number][] }[] = [
  { d: 14, list: [[185, 65], [185, 60]] },
  { d: 15, list: [[195, 65], [185, 65]] },
  { d: 16, list: [[205, 55], [215, 65], [205, 60]] },
  { d: 17, list: [[225, 65], [225, 45]] },
  { d: 18, list: [[225, 55], [225, 60]] },
];

/** Ссылка — только если летние шины этого размера или диаметра есть: на пустые страницы не водим */
function SummerLink({ f, children }: { f: Filter; children: ReactNode }) {
  const summer: Filter = { season: "summer", ...f };
  return applyFilter(summer).length ? <Link href={filterPath(summer)}>{children}</Link> : <span className="num">{children}</span>;
}

/**
 * Постоянный текст страницы «Летние шины»: полезен и до сезона, пока летних шин нет в каталоге, и под списком, когда они есть.
 * Сроки и глубина протектора — ТР ТС 018/2011, как в статьях «Советов»; цены — из прайса.
 */
export default function SummerGuide({ prices, inStock }: { prices: Prices; inStock: boolean }) {
  const faq = [
    { q: "Когда ставить летние шины в Петербурге?", a: "Когда среднесуточная температура держится выше +5…+7 °C и ночных заморозков нет хотя бы неделю. В Петербурге это обычно апрель. В декабре, январе и феврале ездить на летних шинах запрещено." },
    { q: "До какого числа можно ездить на шипах?", a: "До 31 мая включительно: в июне, июле и августе шипованные шины запрещены техническим регламентом ТР ТС 018/2011." },
    { q: "Какой протектор должен быть у летней резины?", a: "У легковой машины — не меньше 1,6 мм. На мокрой дороге изношенная шина держит хуже ещё до этой границы, поэтому комплект лучше проверить до переобувки." },
    { q: "Сколько стоит поставить летние шины?", a: `Полный шиномонтаж четырёх легковых колёс R15 — ${rub(setFull(prices, "car", 15))}, R16 — ${rub(setFull(prices, "car", 16))}, R17 — ${rub(setFull(prices, "car", 17))}. Со своими шинами цена та же.` },
  ];
  return (
    <>
      <section className="section-tight">
        <h2>Размеры летних шин и цена переобувки</h2>
        <p className="small muted" style={{ marginBottom: 12 }}>Размеры, которые чаще ищут в Петербурге. Цена — за полный шиномонтаж четырёх колёс (SUV — кроссоверы и внедорожники), свои шины ставим по той же цене.</p>
        <div className="table-scroll">
          <table className="t t-fit">
            <thead><tr><th scope="col">Диаметр</th><th scope="col">Размеры</th><th scope="col">Легковая</th><th scope="col">SUV</th></tr></thead>
            <tbody>
              {SIZES.map(({ d, list }) => (
                <tr key={d}>
                  <th scope="row"><SummerLink f={{ diameter: d }}>R{d}</SummerLink></th>
                  <td>{list.map(([w, p], i) => <span key={`${w}-${p}`}>{i > 0 && ", "}<SummerLink f={{ width: w, profile: p, diameter: d }}>{w}/{p}</SummerLink></span>)}</td>
                  <td className="num">{rub(setFull(prices, "car", d))}</td>
                  <td className="num">{rub(setFull(prices, "lp", d))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ marginTop: 12 }}><Link href="/shinomontazh/ceny/">Все цены на шиномонтаж, низкий профиль и RunFlat →</Link></p>
      </section>
      <section className="section-tight prose">
        <h2>Как выбрать летнюю резину для города</h2>
        <ul>
          <li><b>Размер.</b> Берите тот, что указан на табличке в проёме водительской двери или в руководстве к машине.</li>
          <li><b>Дождь.</b> Широкие продольные канавки отводят воду из-под колеса — для петербургского лета смотрите на них в первую очередь.</li>
          <li><b>Ямы.</b> Если производитель машины допускает несколько размеров, шина с более высоким профилем лучше переносит удары о ямы и люки.</li>
          <li><b>Нагрузка и скорость.</b> Индексы — не ниже тех, что требует производитель машины.</li>
        </ul>
        <p><Link href="/blog/letnie-shiny-dlya-spb/">Летние шины для Петербурга: дождь, ямы и трамвайные пути →</Link></p>
        {!inStock && <p><Link href="/blog/kogda-pokupat-letnyuyu-rezinu/">Когда покупать летнюю резину →</Link></p>}
      </section>
      <section className="section-tight prose">
        <h2>Вопросы о летних шинах</h2>
        {faq.map((x) => <details key={x.q} className="faq"><summary>{x.q}</summary><p>{x.a}</p></details>)}
        <p><Link href="/voprosy/kogda-menyat-zimnie-na-letnie/">Когда менять зимние шины на летние →</Link></p>
        <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) }} />
      </section>
    </>
  );
}
