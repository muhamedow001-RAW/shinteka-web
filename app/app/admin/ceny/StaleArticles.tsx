import Link from "@/components/Link";
import { staleArticlePrices } from "@/lib/stale-prices";
import CheckedButton from "./CheckedButton";

/** Статьи, где после правки прайса осталась прежняя сумма; нет таких — блока нет */
export default async function StaleArticles() {
  const hits = await staleArticlePrices();
  if (!hits.length) return null;
  const by = Map.groupBy(hits, (h) => h.slug);
  return (
    <section className="panel" id="stati" style={{ margin: "16px 0" }}>
      <h2 className="adm-h2">В статьях осталась прежняя цена: {by.size}</h2>
      <p className="muted">Откройте статью, поменяйте сумму и сохраните — строка отсюда исчезнет. Проверьте и суммы рядом: «за сезон» или «за год» посчитаны из той же цены.</p>
      <ul className="adm-todo">
        {[...by].map(([slug, list]) => (
          <li key={slug} style={{ display: "block" }}>
            <Link href={`/admin/teksty/stati/${slug}/`}>{list[0].name}</Link>
            {list.map((h, i) => (
              <div key={i} className="small" style={{ marginTop: 4 }}>
                <b>{h.was} ₽ → {/^\d/.test(h.now) ? `${h.now} ₽` : h.now}</b> <span className="muted">({h.label}) {h.text}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
      <CheckedButton />
    </section>
  );
}
