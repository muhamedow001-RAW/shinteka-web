import { requireAdmin } from "@/lib/auth";
import { SITE } from "@/lib/site";
import { getDelivery } from "@/lib/store";
import ZonesEditor from "./ZonesEditor";
import Versions from "../_shell/Versions";
import { stamp } from "../_shell/stamp";

export default async function AdminDelivery() {
  await requireAdmin();
  const data = await getDelivery();
  return (
    <>
      <h1>Доставка: зоны и цены</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Цена за заказ фиксированная по зоне. Зоны вложены: точка в центре попадает в зону 1, даже если зона 2 тоже её накрывает.</p>
      <ZonesEditor key={stamp(data)} data={data} apiKey={SITE.ymapsKey} />
      <Versions file="delivery.json" title="Версии зон и цен доставки" />
    </>
  );
}
