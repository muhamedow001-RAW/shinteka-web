import { readAdminAuth, requireAdmin } from "@/lib/auth";
import PasswordForm from "./PasswordForm";

export const dynamic = "force-dynamic";

const msk = (iso: string) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function AdminAccess() {
  await requireAdmin();
  const auth = readAdminAuth();
  return (
    <>
      <h1>Доступы и безопасность</h1>

      <section className="panel stack">
        <h2 className="adm-h2" style={{ margin: 0 }}>Пароль входа</h2>
        <p className="small muted">
          {auth ? `Пароль задан в админке, последний раз изменён ${msk(auth.changedAt)} МСК.` : "Сейчас действует пароль из настроек сервера. После смены здесь он больше не нужен — хранится только зашифрованный отпечаток нового пароля."}
          {" "}После смены все другие устройства выходят из админки.
        </p>
        <PasswordForm />
      </section>

      <section className="panel stack" style={{ marginTop: 16 }}>
        <h2 className="adm-h2" style={{ margin: 0 }}>Кто входит</h2>
        <table className="t">
          <thead><tr><th>Вход</th><th>Роль</th><th>Права</th></tr></thead>
          <tbody><tr><td>Владелец</td><td>Владелец</td><td>Все разделы</td></tr></tbody>
        </table>
        <p className="small muted">Отдельные входы для менеджеров (заказы и звонки без цен и настроек) — следующий шаг, когда появятся сотрудники. Основа уже заложена: у входа есть роль.</p>
      </section>

      <section className="panel stack" style={{ marginTop: 16 }}>
        <h2 className="adm-h2" style={{ margin: 0 }}>Как защищена админка</h2>
        <ul className="small" style={{ margin: 0 }}>
          <li>Вход живёт 12 часов, потом пароль нужно ввести снова.</li>
          <li>Не больше 5 попыток входа за 15 минут.</li>
          <li>Админку нельзя открыть внутри чужого сайта (защита от подмены).</li>
          <li>Ключи ботов, SMS и Tires Sync хранятся только на сервере — в браузер не попадают.</li>
          <li>Каждое сохранение настроек можно откатить — блок «Версии» в разделах.</li>
        </ul>
      </section>
    </>
  );
}
