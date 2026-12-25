import { ShMark } from "@/components/Logo";
import CallButton from "@/components/CallButton";
import type { Metadata } from "next";
import Link from "@/components/Link";
import SiteChrome from "@/components/SiteChrome";
import { sizesList, filterPath, sizeLabel } from "@/lib/catalog";

// Next отдаёт not-found со статусом 404; noindex — на случай мягких 404 из стриминга
export const metadata: Metadata = {
  title: "Страница не найдена",
  robots: { index: false, follow: true },
};

// Несуществующий адрес не попадает в макет витрины — шапку и подвал добавляем здесь
export default function NotFound() {
  return (
    <SiteChrome>
    <div className="wrap section">
      <div className="advice">
        <span className="advice-ic" aria-hidden="true"><ShMark size={30} /></span>
        <div>
          <h1>Такой страницы нет</h1>
          <p className="muted" style={{ marginTop: 8 }}>Возможно, ссылка устарела или в адресе опечатка. Найдите шины по размеру — он написан на боковине, например 205/55 R16.</p>
          <form action="/poisk/" role="search" className="row" style={{ marginTop: 16, maxWidth: 520 }}>
            <div className="field" style={{ flex: 1, minWidth: 200 }}>
              <label htmlFor="nf-q">Размер, бренд или модель</label>
              <input id="nf-q" name="q" placeholder="205/55 R16" maxLength={100} />
            </div>
            <button className="btn btn-primary" type="submit" style={{ alignSelf: "flex-end" }}>Найти</button>
          </form>
          <div className="row" style={{ marginTop: 16 }}>
            <Link className="btn btn-quiet" href="/shiny/">Каталог шин</Link>
            <Link className="btn btn-quiet" href="/shinomontazh/">Шиномонтаж</Link>
          </div>
          <div style={{ marginTop: 16 }}><CallButton variant="link" label="Нужна помощь" /></div>
        </div>
      </div>
      <section className="section-tight">
        <h2>Популярные размеры</h2>
        <div className="row">{sizesList().map((s) => <Link key={s.slug} className="chip" href={filterPath({ width: s.width, profile: s.profile, diameter: s.diameter })}>{sizeLabel(s)}</Link>)}</div>
      </section>
    </div>
    </SiteChrome>
  );
}
