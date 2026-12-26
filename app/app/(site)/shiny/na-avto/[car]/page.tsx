import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import CallbackButton from "@/components/CallbackButton";
import SizeRows from "@/components/SizeRows";
import TireImage from "@/components/TireImage";
import JsonLd, { Crumbs } from "@/components/JsonLd";
import { CARS, CARS_PATH, bar, carPath, carRows, carTires, findCar, findMake, makeOf, makePath, pressureText } from "@/lib/cars";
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
    title: fitTitle(`Шины на ${car.acc} ${diams.join(", ")}: размеры${pressureText(car) ? ", давление" : ""} и цены в СПб`),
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
  // фото и цена «от» в первом экране — самая недорогая шина из подходящих
  const hero = stocked.flatMap((v) => v.items).sort((a, b) => a.price - b.price)[0];
  const anchor = (x: { width: number; profile: number; diameter: number }) => `s-${x.width}-${x.profile}-r${x.diameter}`;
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
  const norm = pressureText(car);
  const hasFull = !!car.pressure?.rows.some((r) => r.fullFront !== undefined);
  const byVersion = versions.map((ver) => `${list(sizes.filter((v) => v.x.version === ver).map((v) => v.label))}${ver ? ` (${ver})` : ""}`).join(", ");

  // у низкого профиля цена другая: если у одного диаметра их две, называем размер, а не диаметр
  const mountLines = [...new Set(bySize.map((v) => `${bySize.some((o) => o.x.diameter === v.x.diameter && o.mount !== v.mount) ? v.label : `R${v.x.diameter}`} — ${rub(v.mount)}`))];

  const FAQ: [string, string][] = [
    [`Какой размер шин на ${car.acc}?`, `Производитель указывает ${byVersion}. Какой стоит на вашей машине, видно на табличке в проёме водительской двери и на боковине шины.`],
    ...(withLoad.length ? [[`Какой индекс нагрузки нужен?`, `Не ниже заводского: ${loads.size === 1 ? `${withLoad[0].x.load}${withLoad.length > 1 ? " для всех размеров" : ""}` : list(withLoad.map((v) => `${v.x.load} для ${v.label}`))}. Больше можно, меньше нельзя.`] as [string, string]] : []),
    [`Сколько стоит шиномонтаж ${car.name}?`, `Полный шиномонтаж четырёх колёс: ${list(mountLines)}. Туда входят снятие и установка, замена шины, балансировка и мойка. Со своими шинами цена та же.`],
    ...(norm ? [[`Какое давление в шинах ${car.ru}?`, `${norm[0].toUpperCase()}${norm.slice(1)}. Это норма для холодных шин из руководства к машине.`] as [string, string]]
      : car.pressure ? [[`Какое давление в шинах ${car.ru}?`, car.pressure.note] as [string, string]] : []),
    ["Можно ли поставить другой размер?", "Размер, категория скорости и нагрузка должны быть предусмотрены производителем машины — это требование Перечня неисправностей. Если хочется другой диаметр, выбирайте из заводского списка."],
  ];

  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "По марке авто", href: CARS_PATH }, ...(parent ? [{ name: parent.name, href: makePath(parent) }] : []), { name: car.name }]} />
      <section className={hero ? "mh" : "section-tight"}>
        {hero && <div className="mh-ph"><TireImage seed={hero.id} season={hero.season} size={300} src={hero.image} alt={`Шина ${hero.brand} ${hero.model}`} /></div>}
        <div className="mh-main">
          <div className="mh-h">
            <h1>Шины на {car.acc}: размеры и цены</h1>
            <p className="lead">Завод указывает для {car.name} {labels.length > 1 ? "размеры" : "размер"} {list(labels)}.</p>
          </div>
          {hero && <div className="mh-from num"><b>от {rub(hero.price)}</b> <span className="muted">за шину</span> {sets.length > 0 && <span className="muted">4 шт с монтажом — от {rub(Math.min(...sets))}</span>}</div>}
          {stocked.length > 1 && <div className="chips">{stocked.map((v) => <a key={v.label} className="chip num" href={`#${anchor(v.x)}`}>{v.label} — от {rub(Math.min(...v.items.map((t) => t.price)))}</a>)}</div>}
          {stocked.length > 0 && <div className="mh-act"><a className="btn btn-primary" href={`#${anchor(stocked[0].x)}`}>Показать шины и цены</a></div>}
          {norm && <p className="mh-facts"><a href="#davlenie">Норма давления</a> — ниже на странице.</p>}
        </div>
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
        <section className="section-tight car-size" key={v.label} id={anchor(v.x)}>
          <h2>{v.label}: что есть и сколько стоит</h2>
          <SizeRows label={`Шины ${v.label}`} rows={v.rows.map((r) => ({ key: r.key, href: r.href, label: r.label, note: r.note, price: rub(r.price), sum: r.set === null ? `осталось ${r.qty} шт` : `4 шт с монтажом ${rub(r.set)}` }))} />
          <p style={{ marginTop: 12 }}><Link className="btn btn-secondary" href={canonicalPath({ width: v.x.width, profile: v.x.profile, diameter: v.x.diameter })}>Выбрать шины {v.label}</Link></p>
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

      {car.pressure && (
        <section className="section-tight" aria-labelledby="davlenie">
          <h2 id="davlenie">Давление в шинах {car.ru}</h2>
          {norm && (
            <div className="table-scroll">
              <table className="t t-fit">
                <thead><tr><th scope="col">Шины</th><th scope="col">Перед / зад, бар</th>{hasFull && <th scope="col">С полной загрузкой</th>}</tr></thead>
                <tbody>
                  {car.pressure.rows.map((r) => (
                    <tr key={r.label}>
                      <td>{r.label}</td>
                      <td className="num">{bar(r.front)} / {bar(r.rear)}</td>
                      {hasFull && <td className="num">{r.fullFront === undefined || r.fullRear === undefined ? "—" : `${bar(r.fullFront)} / ${bar(r.fullRear)}`}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p style={{ marginTop: 12, maxWidth: "65ch" }}>{car.pressure.note}</p>
          {norm && <p style={{ marginTop: 12, maxWidth: "65ch" }}>Мерить нужно на холодных шинах, до поездки. На морозе давление падает, поэтому зимой проверяйте его чаще: <Link href="/voprosy/kakoe-davlenie-v-shinah-zimoy/">какое давление держать зимой</Link>.</p>}
          <p className="small muted">Источник: {car.pressure.source.title}. Проверено {new Date(car.pressure.checked).toLocaleDateString("ru-RU")}. Если на табличке в проёме водительской двери другая цифра, верьте табличке.</p>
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
