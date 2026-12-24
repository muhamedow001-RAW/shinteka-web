import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CallbackButton from "@/components/CallbackButton";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { CARS, CARS_PATH, carPath, carRows, carTires, findCar, findMake, makeOf, makePath } from "@/lib/cars";
import { canonicalPath, rub, sizeLabel } from "@/lib/catalog";
import { wheelFull, wheelKind } from "@/lib/prices";
import { fitDesc, fitTitle, og } from "@/lib/seo";
import { getPrices } from "@/lib/store";
import { geometry } from "@/lib/tirecalc";
import MakeView, { makeMetadata } from "./MakeView";

type Props = { params: Promise<{ car: string }> };
export const dynamic = "force-dynamic";

const cm = (mm: number) => (mm / 10).toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const list = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} и ${a.at(-1)}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { car: slug } = await params;
  const brand = findMake(slug);
  if (brand) return makeMetadata(brand);
  const car = findCar(slug);
  if (!car) return {};
  const stock = car.sizes.flatMap((x) => carTires(x));
  const diams = [...new Set(car.sizes.map((x) => x.diameter))].sort((a, b) => a - b).map((d) => `R${d}`);
  return {
    title: fitTitle(`Шины на ${car.acc} ${diams.join(", ")}: размеры и цены в СПб`),
    description: fitDesc(`${car.ru}: размер шин по данным завода — ${car.sizes.map(sizeLabel).join(", ")}. ${stock.length ? `В наличии от ${rub(Math.min(...stock.map((t) => t.price)))}, ` : ""}цена комплекта с монтажом, шиномонтаж в день покупки.`),
    alternates: { canonical: carPath(car) },
    openGraph: og(carPath(car)),
  };
}

export default async function CarPage({ params }: Props) {
  const { car: slug } = await params;
  const brand = findMake(slug);
  if (brand) return <MakeView make={brand} />;
  const car = findCar(slug);
  if (!car) notFound();
  const parent = makeOf(car);
  const prices = await getPrices();
  const sizes = car.sizes.map((x) => {
    const items = carTires(x);
    return { x, label: sizeLabel(x), items, rows: carRows(prices, car, items), g: geometry(x), mount: 4 * wheelFull(prices, wheelKind({ profile: x.profile, runflat: false }, car.big), x.diameter) };
  });
  const stocked = sizes.filter((v) => v.items.length);
  const missing = sizes.filter((v) => !v.items.length).map((v) => v.label);
  const labels = sizes.map((v) => v.label);
  const sets = sizes.flatMap((v) => v.rows.flatMap((r) => (r.set === null ? [] : [r.set])));
  const withLoad = sizes.filter((v) => v.x.load);
  const bySize = [...sizes].sort((a, b) => a.x.diameter - b.x.diameter);
  // сравниваем только размеры одной версии: у Vesta SW Cross и седана списки разные, менять их местами нельзя
  const spread = (ver?: string) => new Set(bySize.filter((v) => v.x.version === ver).map((v) => v.x.diameter)).size;
  const main = [...new Set(car.sizes.map((x) => x.version))].sort((a, b) => spread(b) - spread(a))[0];
  const same = bySize.filter((v) => v.x.version === main);
  const small = same[0], large = same[same.length - 1];

  // сначала та же марка
  const make = (c: { name: string }) => c.name.split(" ")[0];
  const others = CARS.filter((c) => c.slug !== car.slug).sort((a, b) => Number(make(b) === make(car)) - Number(make(a) === make(car))).slice(0, 12);
  const loads = new Set(withLoad.map((v) => v.x.load));
  const versions = [...new Set(car.sizes.map((x) => x.version))];
  const byVersion = versions.map((ver) => `${list(sizes.filter((v) => v.x.version === ver).map((v) => v.label))}${ver ? ` (${ver})` : ""}`).join(", ");

  const FAQ: [string, string][] = [
    [`Какой размер шин на ${car.acc}?`, `Производитель указывает ${byVersion}. Какой стоит на вашей машине, видно на табличке в проёме водительской двери и на боковине шины.`],
    ...(withLoad.length ? [[`Какой индекс нагрузки нужен?`, `Не ниже заводского: ${loads.size === 1 ? `${withLoad[0].x.load}${withLoad.length > 1 ? " для всех размеров" : ""}` : list(withLoad.map((v) => `${v.x.load} для ${v.label}`))}. Больше можно, меньше нельзя.`] as [string, string]] : []),
    [`Сколько стоит шиномонтаж ${car.name}?`, `Полный шиномонтаж четырёх колёс: ${list([...new Map(bySize.map((v) => [v.x.diameter, `R${v.x.diameter} — ${rub(v.mount)}`])).values()])}. Туда входят снятие и установка, замена шины, балансировка и мойка. Со своими шинами цена та же.`],
    ["Можно ли поставить другой размер?", "Размер, категория скорости и нагрузка должны быть предусмотрены производителем машины — это требование Перечня неисправностей. Если хочется другой диаметр, выбирайте из заводского списка."],
  ];

  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "По марке авто", href: CARS_PATH }, ...(parent ? [{ name: parent.name, href: makePath(parent) }] : []), { name: car.name }]} />
      <section className="section-tight">
        <h1>Шины на {car.acc}: размеры и цены</h1>
        <p className="lead">
          Завод указывает для {car.name} {labels.length > 1 ? "размеры" : "размер"} {list(labels)}.
          {sets.length ? ` Комплект из четырёх шин вместе с шиномонтажом — от ${rub(Math.min(...sets))}.` : ""}
        </p>
      </section>

      <section className="section-tight" aria-labelledby="car-sizes">
        <h2 id="car-sizes">Размер шин {car.ru}</h2>
        <div className="table-scroll">
          <table className="t t-fit t-set">
            <thead><tr><th scope="col">Размер</th><th scope="col">Индекс нагрузки</th><th scope="col">В наличии</th></tr></thead>
            <tbody>
              {sizes.map((v) => (
                <tr key={v.label}>
                  <td>{v.items.length ? <Link href={canonicalPath({ width: v.x.width, profile: v.x.profile, diameter: v.x.diameter })}>{v.label}</Link> : <b>{v.label}</b>}{v.x.version && <span className="small muted"> {v.x.version}</span>}</td>
                  <td>{v.x.load ? `от ${v.x.load}` : "по табличке"}</td>
                  <td className="num">{v.items.length ? `от ${rub(Math.min(...v.items.map((t) => t.price)))}` : <span className="small muted">сейчас нет</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ marginTop: 12, maxWidth: "65ch" }}>{car.note}</p>
        <p className="small muted">Источник: {car.source.title}. Проверено {new Date(car.checked).toLocaleDateString("ru-RU")}. Перед покупкой сверьте размер с табличкой в проёме водительской двери.</p>
      </section>

      {stocked.map((v) => (
        <section className="section-tight" key={v.label}>
          <h2>{v.label}: что есть и сколько стоит</h2>
          <div className="table-scroll">
            <table className="t t-fit t-set">
              <thead><tr><th scope="col">Модель</th><th scope="col">За шину</th><th scope="col">4 шт с монтажом</th></tr></thead>
              <tbody>
                {v.rows.map((r) => (
                  <tr key={r.key}>
                    <td><Link href={r.href}>{r.label}</Link> <span className="small muted">{r.note}</span></td>
                    <td className="num">{rub(r.price)}</td>
                    <td className="num">{r.set === null ? <span className="small muted">есть {r.qty} шт</span> : rub(r.set)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ marginTop: 12 }}><Link href={canonicalPath({ width: v.x.width, profile: v.x.profile, diameter: v.x.diameter })}>Выбрать и заказать шины {v.label} →</Link></p>
        </section>
      ))}

      {missing.length > 0 && (
        <section className="section-tight">
          <div className="panel">
            <h2>{list(missing)}: сейчас нет в наличии</h2>
            <p style={{ marginBottom: 12, maxWidth: "65ch" }}>Ассортимент обновляется каждую неделю. Оставьте телефон, и мы позвоним, расскажем, что есть под вашу машину.</p>
            <CallbackButton label="Перезвоните мне" />
          </div>
        </section>
      )}

      {small.x.diameter !== large.x.diameter && (
        <section className="section-tight" aria-labelledby="car-choose">
          <h2 id="car-choose">Какой размер выбрать: R{small.x.diameter} или R{large.x.diameter}</h2>
          <p style={{ marginBottom: 12, maxWidth: "65ch" }}>
            У {small.label} боковина {cm(small.g.sidewall)} см, у {large.label} — {cm(large.g.sidewall)} см. {small.g.sidewall > large.g.sidewall ? "Чем она выше, тем мягче машина проходит ямы и тем меньше риск погнуть диск. С меньшей боковиной машина точнее держит поворот, зато удары жёстче." : "Разница небольшая, поэтому выбирайте по дискам, которые уже есть, и по цене комплекта."}
          </p>
          <div className="table-scroll">
            <table className="t t-fit">
              <thead><tr><th scope="col">Размер</th><th scope="col">Высота колеса</th><th scope="col">Боковина</th><th scope="col">Монтаж, 4 шт</th></tr></thead>
              <tbody>{same.map((v) => <tr key={v.label}><td>{v.label}</td><td className="num">{cm(v.g.outer)} см</td><td className="num">{cm(v.g.sidewall)} см</td><td className="num">{rub(v.mount)}</td></tr>)}</tbody>
            </table>
          </div>
          <p style={{ marginTop: 12 }}>Сравнить любые два размера можно в <Link href="/sovety/kalkulyator-shin/">шинном калькуляторе</Link>.</p>
        </section>
      )}

      <section className="section-tight prose">
        <h2>Частые вопросы</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
        <p>Подробнее: <Link href="/voprosy/kak-uznat-razmer-shin-svoey-mashiny/">где посмотреть размер шин на машине</Link>, <Link href="/voprosy/chto-oznachaet-indeks-nagruzki/">что значит индекс нагрузки</Link>, <Link href="/shinomontazh/ceny/">цены на шиномонтаж</Link>.</p>
      </section>

      <section className="section-tight">
        <h2>Шины на другие машины</h2>
        <div className="row">{others.map((c) => <Link key={c.slug} className="chip" href={carPath(c)}>{c.name}</Link>)}</div>
        <p style={{ marginTop: 12 }}>{parent && <><Link href={makePath(parent)}>Все шины на {parent.acc} →</Link> &nbsp; </>}<Link href={CARS_PATH}>Все машины →</Link></p>
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }} />
    </div>
  );
}
