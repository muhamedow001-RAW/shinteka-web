import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default function Vhod() {
  return (
    <div style={{ maxWidth: 400, margin: "48px auto" }} className="panel stack">
      <h1>Вход в админку</h1>
      <LoginForm />
      {process.env.TRUST_PROXY !== "1" && <p className="small muted">Проще без пароля: на рабочем столе ярлык «Шинтека — УПРАВЛЕНИЕ». Он открывает админку сразу.</p>}
    </div>
  );
}
