import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, readToken } from "./lib/session";

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();
  if (readToken(req.cookies.get(COOKIE)?.value) !== null) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  return NextResponse.redirect(new URL("/admin/login", req.url));
}
export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
