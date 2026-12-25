import Link from "@/components/Link";
import { requireAdmin } from "@/lib/auth";
import { legalReady } from "@/lib/legal";
import { getLegal } from "@/lib/store";
import LegalForm from "./LegalForm";
import Versions from "../_shell/Versions";
import { stamp } from "../_shell/stamp";

export default async function AdminLegal() {
  await requireAdmin();
  const legal = await getLegal();
  return (
    <>
      <h1>Реквизиты</h1>
      <p className="muted" style={{ marginBottom: 16 }}>
        Нужны по закону о персональных данных (152-ФЗ): подставляются в <Link href="/politika/">политику конфиденциальности</Link> и <Link href="/soglasie/">согласие на обработку данных</Link>.
        {!legalReady(legal) && <b> Пока не заполнены оператор, ИНН и почта — документы неполные, счётчики до этого не включайте.</b>}
      </p>
      <LegalForm key={stamp(legal)} saved={legal} />
      <Versions file="legal.json" title="Версии реквизитов" />
    </>
  );
}
