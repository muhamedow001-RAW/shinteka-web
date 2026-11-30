import { NextResponse, type NextRequest } from "next/server";

// Первый рубеж: без куки админки — на страницу входа. Подпись проверяет requireAdmin() на сервере.
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/vhod") && !req.cookies.has("shk_admin")) {
    return NextResponse.redirect(new URL("/admin/vhod/", req.url));
  }
  const res = NextResponse.next();
  if (pathname.startsWith("/admin")) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "no-store");
  }
  return res;
}

export const config = { matcher: ["/admin/:path*"] };
