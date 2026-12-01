import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { legalReady } from "@/lib/legal";
import { getLegal } from "@/lib/store";
import LegalForm from "./LegalForm";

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
      <LegalForm saved={legal} />
    </>
  );
}
