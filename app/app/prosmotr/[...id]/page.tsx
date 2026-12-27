import type { ComponentType } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleView from "@/components/ArticleView";
import SiteChrome from "@/components/SiteChrome";
import { requireAdmin } from "@/lib/auth";
import { brandsInStock, catalog, filterPath, popularSizes } from "@/lib/catalog";
import { CARS, MAKES } from "@/lib/cars";
import { modelPages } from "@/lib/models-seen";
import { getActivePoints } from "@/lib/store";
import { getArticle } from "@/lib/texts/articles";
import type { PageId } from "@/lib/texts/registry";
import { getDraft, setPreview } from "@/lib/texts/store";
import Home from "@/app/(site)/page";
import Blog from "@/app/(site)/blog/page";
import Brands from "@/app/(site)/brendy/page";
import Dostavka from "@/app/(site)/dostavka/page";
import Garantiya from "@/app/(site)/garantiya/page";
import Kontakty from "@/app/(site)/kontakty/page";
import Korzina from "@/app/(site)/korzina/page";
import ONas from "@/app/(site)/o-nas/page";
import Partneram from "@/app/(site)/partneram/page";
import BezSklada from "@/app/(site)/partneram/bez-sklada/page";
import PunktVydachi from "@/app/(site)/partneram/punkt-vydachi/page";
import Shinomontazham from "@/app/(site)/partneram/shinomontazham/page";
import Poisk from "@/app/(site)/poisk/page";
import Politika from "@/app/(site)/politika/page";
import Redakciya from "@/app/(site)/redakciya/page";
import TirePage from "@/app/(site)/shina/[slug]/page";
import Shinomontazh from "@/app/(site)/shinomontazh/page";
import Ceny from "@/app/(site)/shinomontazh/ceny/page";
import RemontDiskov from "@/app/(site)/shinomontazh/remont-diskov/page";
import RemontShin from "@/app/(site)/shinomontazh/remont-shin/page";
import PointPage from "@/app/(site)/shinomontazh/[point]/page";
import Listing from "@/app/(site)/shiny/[[...slug]]/page";
import CarsPage from "@/app/(site)/shiny/na-avto/page";
import CarPage from "@/app/(site)/shiny/na-avto/[car]/page";
import Krossovery from "@/app/(site)/shiny/dlya-krossoverov/page";
import Legkogruzovye from "@/app/(site)/shiny/legkogruzovye/page";
import RunFlat from "@/app/(site)/shiny/runflat/page";
import Ustanovka from "@/app/(site)/shiny-s-ustanovkoy/page";
import Soglasie from "@/app/(site)/soglasie/page";
import Kalkulyator from "@/app/(site)/sovety/kalkulyator-shin/page";
import Sovety from "@/app/(site)/sovety/page";
import Tochki from "@/app/(site)/tochki/page";
import Voprosy from "@/app/(site)/voprosy/page";
import NotFoundPage from "@/app/not-found";
import PreviewGuard from "./PreviewGuard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Предпросмотр", robots: { index: false, follow: false } };

type Params = Record<string, string | string[]>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- у страниц разные params, набор проверяет тест
type AnyPage = ComponentType<any>;
const slugOf = (path: string) => path.split("/").filter(Boolean).slice(1);

/** Страница витрины и пример адреса: страница бренда показывается на первом бренде каталога и так далее */
const PREVIEW: Record<Exclude<PageId, "zakaz">, [AnyPage, (() => Params | null | Promise<Params | null>)?]> = {
  glavnaya: [Home], obshee: [Home], dostavka: [Dostavka], garantiya: [Garantiya], kontakty: [Kontakty], "o-nas": [ONas], tochki: [Tochki], redakciya: [Redakciya],
  politika: [Politika], soglasie: [Soglasie], shinomontazh: [Shinomontazh], ceny: [Ceny], "remont-shin": [RemontShin], "remont-diskov": [RemontDiskov], ustanovka: [Ustanovka],
  tochka: [PointPage, async () => { const p = (await getActivePoints())[0]; return p ? { point: p.slug } : null; }],
  katalog: [Listing, () => { const s = popularSizes()[0]; return { slug: s ? slugOf(filterPath({ width: s.width, profile: s.profile, diameter: s.diameter })) : [] }; }],
  letnie: [Listing, () => ({ slug: ["letnie"] })],
  brend: [Listing, () => { const b = brandsInStock()[0]; return b ? { slug: [b.slug] } : null; }],
  model: [Listing, () => { const m = modelPages()[0]; return m ? { slug: slugOf(m.path) } : null; }],
  kartochka: [TirePage, () => { const x = catalog()[0]; return x ? { slug: x.slug } : null; }],
  krossovery: [Krossovery], legkogruzovye: [Legkogruzovye], runflat: [RunFlat], "na-avto": [CarsPage],
  mashina: [CarPage, () => ({ car: CARS[0].slug })], marka: [CarPage, () => ({ car: MAKES[0].slug })],
  brendy: [Brands], poisk: [Poisk], korzina: [Korzina], "net-stranicy": [NotFoundPage],
  sovety: [Sovety], voprosy: [Voprosy], blog: [Blog], kalkulyator: [Kalkulyator],
  partneram: [Partneram], shinomontazham: [Shinomontazham], "bez-sklada": [BezSklada], "punkt-vydachi": [PunktVydachi],
};

/** Настоящая страница сайта с несохранёнными правками. Видит только вошедший в админку, счётчики не работают, ничего не отправляется. */
export default async function Preview({ params, searchParams }: { params: Promise<{ id: string[] }>; searchParams: Promise<{ d?: string }> }) {
  await requireAdmin();
  const id = (await params).id.join("/");
  const { d } = await searchParams;
  const draft = typeof d === "string" ? getDraft(d, id) : null;
  if (draft) setPreview(id, draft);

  if (id.startsWith("stati/")) {
    const a = await getArticle(id.slice(6));
    if (!a || a.status !== "published") notFound();
    return <><PreviewGuard /><SiteChrome preview><ArticleView a={a} /></SiteChrome></>;
  }
  const found = Object.hasOwn(PREVIEW, id) ? PREVIEW[id as keyof typeof PREVIEW] : null;
  if (!found) notFound();
  const [Page, sample] = found;
  const p = sample ? await sample() : {};
  if (!p) return <p className="wrap section">Сейчас показать нечего: в каталоге нет подходящих шин. Правки сохранятся и появятся вместе с товаром.</p>;
  const body = <Page params={Promise.resolve(p)} searchParams={Promise.resolve({})} />;
  return <><PreviewGuard />{id === "net-stranicy" ? body : <SiteChrome preview>{body}</SiteChrome>}</>;
}
