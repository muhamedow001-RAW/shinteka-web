import { cookies } from "next/headers";
import { ADMIN_COOKIE, makeToken } from "@/lib/auth";
import { checkLocalLogin } from "@/lib/local-login";
import { rateLimit } from "@/lib/security";
import { shared } from "@/lib/shared";

// Вход ярлыком с рабочего стола владельца (lib/local-login.ts). Ошибка — обычная страница входа, без объяснения причины.
export const dynamic = "force-dynamic";
const used = shared("local-login", () => new Map<string, number>());
// адрес ответа — относительный: за каким хостом открыли, там и остаёмся
const go = (path: string) => new Response(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const p = { host: req.headers.get("host"), exp: q.get("e") ?? "", nonce: q.get("n") ?? "", sig: q.get("s") ?? "" };
  if (!(await rateLimit("local-login", 20, 60_000))) return go("/admin/vhod/");
  if (!checkLocalLogin(p, { secret: process.env.ADMIN_SECRET, trustProxy: process.env.TRUST_PROXY }, used)) return go("/admin/vhod/");
  const token = makeToken();
  if (!token) return go("/admin/vhod/");
  (await cookies()).set(ADMIN_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 12 * 3600 });
  return go("/admin/");
}
