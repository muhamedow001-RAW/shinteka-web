import Link from "@/components/Link";
import type { Legal } from "@/lib/legal";

/** Реквизиты оператора персональных данных; не заполнены — честно пишем, что уточняются */
export default function Operator({ legal }: { legal: Legal }) {
  if (!legal.operator) {
    return <p><b>Оператор:</b> интернет-магазин «Шинтека». Реквизиты уточняются; по вопросам обработки данных — через <Link href="/kontakty/">контакты</Link>.</p>;
  }
  return (
    <p>
      <b>Оператор:</b> {legal.operator}
      {legal.inn && <>, ИНН {legal.inn}</>}
      {legal.ogrn && <>, {legal.ogrn.length === 15 ? "ОГРНИП" : "ОГРН"} {legal.ogrn}</>}
      {legal.address && <>, {legal.address}</>}.
      {legal.email && <> Почта для запросов по персональным данным: <a href={`mailto:${legal.email}`}>{legal.email}</a>.</>}
    </p>
  );
}

/** Куда писать по персональным данным */
export function PdContact({ email }: { email: string }) {
  return email ? <>на <a href={`mailto:${email}`}>{email}</a></> : <>через <Link href="/kontakty/">контакты</Link></>;
}
