import LoginForm from "./LoginForm";

export default function Vhod() {
  return (
    <div style={{ maxWidth: 400, margin: "48px auto" }} className="panel stack">
      <h1>Вход в админку</h1>
      <LoginForm />
    </div>
  );
}
