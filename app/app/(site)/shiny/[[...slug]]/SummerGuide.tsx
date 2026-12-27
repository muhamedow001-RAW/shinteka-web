import type { ReactNode } from "react";
import Link from "@/components/Link";
import { applyFilter, filterPath, rub, type Filter } from "@/lib/catalog";
import { setFull, type Prices } from "@/lib/prices";
import { pageTexts } from "@/lib/texts/render";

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
export default async function SummerGuide({ prices, inStock }: { prices: Prices; inStock: boolean }) {
  const at = (d: number) => rub(setFull(prices, "car", d));
  const t = await pageTexts("letnie", { "монтаж R15": at(15), "монтаж R16": at(16), "монтаж R17": at(17) });
  return (
    <>
      {t.on("sizes") && <section className="section-tight">
        <h2>{t.r("sizes.h2")}</h2>
        {t.p("sizes.note", { className: "small muted", style: { marginBottom: 12 } })}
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
        <p style={{ marginTop: 12 }}><Link href="/shinomontazh/ceny/">{t.s("sizes.link")}</Link></p>
      </section>}
      {t.on("how") && <section className="section-tight prose">
        <h2>{t.r("how.h2")}</h2>
        <ul>{t.li("how.list")}</ul>
        {t.p("how.link")}
        {!inStock && t.p("how.early")}
      </section>}
      {t.on("faq") && <section className="section-tight prose">
        <h2>{t.r("faq.h2")}</h2>
        {t.faq("faq.list")}
        {t.p("faq.more")}
        {t.faqLd("faq.list")}
      </section>}
    </>
  );
}
