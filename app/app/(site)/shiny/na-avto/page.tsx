import type { Metadata } from "next";
import Link from "@/components/Link";
import CallbackButton from "@/components/CallbackButton";
import { Crumbs } from "@/components/JsonLd";
import SizePicker from "@/components/SizePicker";
import { offerSeason, SEASON_CONTENT } from "@/lib/season";
import { CARS, CARS_PATH, MAKES, carPath, carTires, makePath } from "@/lib/cars";
import { catalog, rub, sizeLabel } from "@/lib/catalog";
import { fitDesc, fitTitle, og } from "@/lib/seo";

// Цены «от» берутся из каталога Tires Sync — страница строится на запрос
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: fitTitle("Размер шин по марке авто: заводские размеры и цены в СПб"),
  description: fitDesc("Заводские размеры шин для LADA, Haval, Kia, Hyundai, Geely, Chery, Belgee, Tenet: что есть в наличии в Санкт-Петербурге и сколько стоит комплект с монтажом."),
  alternates: { canonical: CARS_PATH },
  openGraph: og(CARS_PATH),
};

export default function CarsPage() {
  return (
    <div className="wrap">
      <Crumbs items={[{ name: "Шины", href: "/shiny/" }, { name: "По марке авто" }]} />
      <section className="section-tight">
        <h1>Шины по марке авто</h1>
        <p className="lead">Выберите машину: покажем размеры, которые назвал завод, шины в наличии и цену комплекта вместе с монтажом.</p>
      </section>
      <section className="section-tight">
        <h2>Для каких машин есть размеры</h2>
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
        <p className="small muted" style={{ marginTop: 12 }}>Размеры берём у производителей и их официальных дилеров и добавляем машины по одной, после проверки.</p>
      </section>
      <section className="section-tight">
        <h2>Вашей машины нет в списке?</h2>
        <p style={{ marginBottom: 16, maxWidth: "65ch" }}>Размер написан на табличке в проёме водительской двери и на боковине шины. Где ещё его посмотреть, рассказали в статье <Link href="/voprosy/kak-uznat-razmer-shin-svoey-mashiny/">«Как узнать размер шин своей машины»</Link>.</p>
        <SizePicker initial={{ season: SEASON_CONTENT[offerSeason(catalog())].slug }} />
        <div className="row" style={{ marginTop: 16 }}><CallbackButton label="Перезвоните мне" /></div>
      </section>
    </div>
  );
}
