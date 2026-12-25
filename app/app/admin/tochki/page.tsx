import Link from "@/components/Link";
import { requireAdmin } from "@/lib/auth";
import { getPoints } from "@/lib/store";
import PointForm from "./PointForm";
import PointToggle from "./PointToggle";
import { SITE } from "@/lib/site";
import Versions from "../_shell/Versions";
import { stamp } from "../_shell/stamp";

export default async function AdminPoints({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireAdmin();
  const points = await getPoints();
  const { edit } = await searchParams;
  const current = points.find((p) => p.id === edit);
  return (
    <>
      <h1>Точки</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Точек может быть сколько угодно. Активная точка сразу появляется на карте сайта, в записи на монтаж и в оформлении заказа. Удалять не нужно — выключайте.</p>
      <table className="t">
        <thead><tr><th>Точка</th><th>Адрес</th><th>Постов</th><th>Статус</th><th></th></tr></thead>
        <tbody>{points.map((p) => (
          <tr key={p.id}>
            <td><b>{p.name}</b><div className="small muted">/{p.slug}/</div></td>
            <td>{p.address}{p.note && <div className="small" style={{ color: "var(--c-warning)" }}>{p.note}</div>}</td>
            <td>{p.posts}</td>
            <td><span className={`pill ${p.active ? "ok" : "off"}`}>{p.active ? "на сайте" : "скрыта"}</span></td>
            <td className="row" style={{ gap: 8 }}><Link className="btn btn-quiet btn-sm" href={`/admin/tochki/?edit=${p.id}`}>Изменить</Link><PointToggle id={p.id} active={p.active} /></td>
          </tr>
        ))}</tbody>
      </table>
      <section className="panel" style={{ marginTop: 24 }} id="form">
        <h2>{current ? `Изменить: ${current.name}` : "Добавить точку"}</h2>
        <PointForm key={`${current?.id ?? "new"}-${stamp(current)}`} point={current} apiKey={SITE.ymapsKey} />
        {current && <p style={{ marginTop: 12 }}><Link href="/admin/tochki/">+ Добавить новую точку</Link></p>}
      </section>
      <Versions file="points.json" title="Версии списка точек" />
    </>
  );
}
