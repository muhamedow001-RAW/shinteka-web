import Link from "@/components/Link";
import CallbackButton from "@/components/CallbackButton";
import { Crumbs } from "@/components/JsonLd";
import SizePicker from "@/components/SizePicker";
import { offerSeason, SEASON_CONTENT } from "@/lib/season";
import { CARS, CARS_PATH, MAKES, carPath, carTires, makePath } from "@/lib/cars";
import { catalog, rub, sizeLabel } from "@/lib/catalog";
import { pageMeta, pageTexts } from "@/lib/texts/render";

// Цены «от» берутся из каталога Tires Sync — страница строится на запрос
export const dynamic = "force-dynamic";

export const generateMetadata = () => pageMeta("na-avto", CARS_PATH);

export default async function CarsPage() {
  const t = await pageTexts("na-avto");
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "По марке авто" }]} />
      <section className="section-tight">
        <h1>{t.r("hero.h1")}</h1>
        {t.p("hero.lead", { className: "lead" })}
      </section>
      <section className="section-tight">
        <h2>{t.r("list.h2")}</h2>
        <div className="row" style={{ marginBottom: 16 }}>{MAKES.map((m) => <Link key={m.slug} className="chip" href={makePath(m)}>Шины на {m.acc}</Link>)}</div>
        <div className="brand-models">
          {CARS.map((c) => {
            const prices = c.sizes.flatMap((x) => carTires(x)).map((t) => t.price);
            return (
              <Link key={c.slug} href={carPath(c)} className="brand-model">
                <b>{c.name}</b>
                <span className="small muted">{c.sizes.map(sizeLabel).join(", ")}</span>
                <span className="num">{prices.length ? `от ${rub(Math.min(...prices))}` : "размеры и монтаж"}</span>
              </Link>
            );
          })}
        </div>
        {t.p("list.note", { className: "small muted", style: { marginTop: 12 } })}
      </section>
      {t.on("none") && <section className="section-tight">
        <h2>{t.r("none.h2")}</h2>
        {t.p("none.text", { style: { marginBottom: 16, maxWidth: "65ch" } })}
        <SizePicker initial={{ season: SEASON_CONTENT[offerSeason(catalog())].slug }} />
        <div className="row" style={{ marginTop: 16 }}><CallbackButton label={t.s("none.cb")} /></div>
      </section>}
    </div>
  );
}
