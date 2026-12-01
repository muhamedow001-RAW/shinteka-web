import { requireAdmin } from "@/lib/auth";
import { getIntegrations } from "@/lib/store";
import IntegrationsForm from "./IntegrationsForm";

export default async function AdminIntegrations() {
  await requireAdmin();
  const cfg = await getIntegrations();
  return (
    <>
      <h1>Интеграции</h1>
      <p className="muted" style={{ marginBottom: 16 }}>Вставьте только номер или код из кабинета сервиса — код счётчиков сайт соберёт сам. Пустое поле — интеграция выключена.</p>
      <IntegrationsForm cfg={cfg} />
    </>
  );
}
