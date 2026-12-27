import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import CallbackButton from "@/components/CallbackButton";
import SizeRows from "@/components/SizeRows";
import TireImage from "@/components/TireImage";
import { Crumbs } from "@/components/JsonLd";
import { CARS, CARS_PATH, type Car, bar, carPath, carRows, carTires, findCar, findMake, makeOf, makePath, pressureText } from "@/lib/cars";
import { canonicalPath, rub, sizeLabel } from "@/lib/catalog";
import { wheelFull, wheelKind } from "@/lib/prices";
import { pageMeta, pageTexts } from "@/lib/texts/render";
import { getPrices } from "@/lib/store";
import { geometry } from "@/lib/tirecalc";
import MakeView, { makeMetadata } from "./MakeView";

type Props = { params: Promise<{ car: string }> };
export const dynamic = "force-dynamic";

const cm = (mm: number) => (mm / 10).toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const list = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} и ${a.at(-1)}`);

const varsOf = (car: Car) => ({ "машину": car.acc, "машины": car.ru, "машина": car.name, "По-русски": car.ru, "размеры": list(car.sizes.map(sizeLabel)), "слово размеры": car.sizes.length > 1 ? "размеры" : "размер" });
const day = (d: string) => new Date(d).toLocaleDateString("ru-RU");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { car: slug } = await params;
  const brand = findMake(slug);
  if (brand) return makeMetadata(brand);
  const car = findCar(slug);
  if (!car) return {};
  const stock = car.sizes.flatMap((x) => carTires(x));
  const diams = [...new Set(car.sizes.map((x) => x.diameter))].sort((a, b) => a - b).map((d) => `R${d}`);
  return pageMeta("mashina", carPath(car), {
    ...varsOf(car), "диаметры": diams.join(", "), "давление": pressureText(car) ? ", давление" : "", "размеры": car.sizes.map(sizeLabel).join(", "),
    "наличие": stock.length ? `В наличии от ${rub(Math.min(...stock.map((t) => t.price)))}, ` : "",
  });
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
  const sets = sizes.flatMap((v) => v.rows.flatMap((r) => (r.set === null ? [] : [r.set])));
  const withLoad = sizes.filter((v) => v.x.load);
  const bySize = [...sizes].sort((a, b) => a.x.diameter - b.x.diameter);
  // сравниваем только размеры одной версии: у Vesta SW Cross и седана списки разные, менять их местами нельзя
  const spread = (ver?: string) => new Set(bySize.filter((v) => v.x.version === ver).map((v) => v.x.diameter)).size;
  const main = [...new Set(car.sizes.map((x) => x.version))].sort((a, b) => spread(b) - spread(a))[0];
  const same = bySize.filter((v) => v.x.version === main);
  const small = same[0], large = same[same.length - 1];

  // сначала та же марка
  const markOf = (c: { name: string }) => c.name.split(" ")[0];
  const others = CARS.filter((c) => c.slug !== car.slug).sort((a, b) => Number(markOf(b) === markOf(car)) - Number(markOf(a) === markOf(car))).slice(0, 12);
  const loads = new Set(withLoad.map((v) => v.x.load));
  const versions = [...new Set(car.sizes.map((x) => x.version))];
  const norm = pressureText(car);
  const hasFull = !!car.pressure?.rows.some((r) => r.fullFront !== undefined);
  const byVersion = versions.map((ver) => `${list(sizes.filter((v) => v.x.version === ver).map((v) => v.label))}${ver ? ` (${ver})` : ""}`).join(", ");

  // у низкого профиля цена другая: если у одного диаметра их две, называем размер, а не диаметр
  const mountLines = [...new Set(bySize.map((v) => `${bySize.some((o) => o.x.diameter === v.x.diameter && o.mount !== v.mount) ? v.label : `R${v.x.diameter}`} — ${rub(v.mount)}`))];

  const base = await pageTexts("mashina", {
    ...varsOf(car), "размеры с версиями": byVersion, "цены монтажа": list(mountLines), "нет размеров": list(missing), "марку": parent?.acc ?? "", "Норма": norm ? `${norm[0].toUpperCase()}${norm.slice(1)}` : null,
    "нагрузка": withLoad.length ? (loads.size === 1 ? `${withLoad[0].x.load}${withLoad.length > 1 ? " для всех размеров" : ""}` : list(withLoad.map((v) => `${v.x.load} для ${v.label}`))) : null,
    "меньший": `R${small.x.diameter}`, "больший": `R${large.x.diameter}`, "меньший размер": small.label, "больший размер": large.label, "боковина меньшего": cm(small.g.sidewall), "боковина большего": cm(large.g.sidewall),
    "источник": car.source.title, "дата": day(car.checked),
  });
  const t = base.with({ "ответ о давлении": car.pressure ? (norm ? base.s("faq.norm") : car.pressure.note) : null });
  const wide = { style: { marginTop: 12, maxWidth: "65ch" } };

  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "По марке авто", href: CARS_PATH }, ...(parent ? [{ name: parent.name, href: makePath(parent) }] : []), { name: car.name }]} />
      <section className={hero ? "mh" : "section-tight"}>
        {hero && <div className="mh-ph"><TireImage seed={hero.id} season={hero.season} size={300} src={hero.image} alt={`Шина ${hero.brand} ${hero.model}`} /></div>}
        <div className="mh-main">
          <div className="mh-h">
            <h1>{t.r("hero.h1")}</h1>
            <p className="lead">{t.r("hero.lead")}</p>
          </div>
          {hero && <div className="mh-from num"><b>от {rub(hero.price)}</b> <span className="muted">за шину</span> {sets.length > 0 && <span className="muted">4 шт с монтажом — от {rub(Math.min(...sets))}</span>}</div>}
          {stocked.length > 1 && <div className="chips">{stocked.map((v) => <a key={v.label} className="chip num" href={`#${anchor(v.x)}`}>{v.label} — от {rub(Math.min(...v.items.map((t) => t.price)))}</a>)}</div>}
          {stocked.length > 0 && <div className="mh-act"><a className="btn btn-primary" href={`#${anchor(stocked[0].x)}`}>{t.s("hero.btn")}</a></div>}
          {norm && <p className="mh-facts">{t.r("hero.norm")}</p>}
        </div>
      </section>

      <section className="section-tight" aria-labelledby="car-sizes">
        <h2 id="car-sizes">{t.r("sizes.h2")}</h2>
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
        {t.p("sizes.source", { className: "small muted" })}
      </section>

      {stocked.map((v) => (
        <section className="section-tight car-size" key={v.label} id={anchor(v.x)}>
          <h2>{t.with({ "размер": v.label }).r("sizes.each")}</h2>
          <SizeRows label={`Шины ${v.label}`} rows={v.rows.map((r) => ({ key: r.key, href: r.href, label: r.label, note: r.note, price: rub(r.price), sum: r.set === null ? `осталось ${r.qty} шт` : `4 шт с монтажом ${rub(r.set)}` }))} />
          <p style={{ marginTop: 12 }}><Link className="btn btn-secondary" href={canonicalPath({ width: v.x.width, profile: v.x.profile, diameter: v.x.diameter })}>{t.with({ "размер": v.label }).s("sizes.pick")}</Link></p>
        </section>
      ))}

      {missing.length > 0 && t.on("missing") && (
        <section className="section-tight">
          <div className="panel">
            <h2>{t.r("missing.h2")}</h2>
            {t.p("missing.text", { style: { marginBottom: 12, maxWidth: "65ch" } })}
            <CallbackButton label={t.s("missing.cb")} />
          </div>
        </section>
      )}

      {car.pressure && t.on("pressure") && (
        <section className="section-tight" aria-labelledby="davlenie">
          <h2 id="davlenie">{t.r("pressure.h2")}</h2>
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
          {norm && t.p("pressure.text", wide)}
          {t.with({ "источник": car.pressure.source.title, "дата": day(car.pressure.checked) }).p("pressure.source", { className: "small muted" })}
        </section>
      )}

      {small.x.diameter !== large.x.diameter && t.on("choose") && (
        <section className="section-tight" aria-labelledby="car-choose">
          <h2 id="car-choose">{t.r("choose.h2")}</h2>
          <p style={{ marginBottom: 12, maxWidth: "65ch" }}>
            {t.r("choose.text")} {t.r(small.g.sidewall > large.g.sidewall ? "choose.higher" : "choose.equal")}
          </p>
          <div className="table-scroll">
            <table className="t t-fit">
              <thead><tr><th scope="col">Размер</th><th scope="col">Высота колеса</th><th scope="col">Боковина</th><th scope="col">Монтаж, 4 шт</th></tr></thead>
              <tbody>{same.map((v) => <tr key={v.label}><td>{v.label}</td><td className="num">{cm(v.g.outer)} см</td><td className="num">{cm(v.g.sidewall)} см</td><td className="num">{rub(v.mount)}</td></tr>)}</tbody>
            </table>
          </div>
          {t.p("choose.more", { style: { marginTop: 12 } })}
        </section>
      )}

      {t.on("faq") && <section className="section-tight prose">
        <h2>{t.r("faq.h2")}</h2>
        {t.faq("faq.list")}
        {t.p("faq.more")}
        {t.faqLd("faq.list")}
      </section>}

      <section className="section-tight">
        <h2>{t.r("others.h2")}</h2>
        <div className="row">{others.map((c) => <Link key={c.slug} className="chip" href={carPath(c)}>{c.name}</Link>)}</div>
        <p style={{ marginTop: 12 }}>{parent && <><Link href={makePath(parent)}>{t.s("others.make")}</Link> &nbsp; </>}<Link href={CARS_PATH}>{t.s("others.all")}</Link></p>
      </section>
    </div>
  );
}
