import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isAuthorized } from "@/lib/auth";

/** Gates staff pages and staff APIs when ADMIN_PASSWORD is configured.
 *  Public routes (/, /order, /track, /api/public/*, /api/health) never match. */
export async function proxy(request: NextRequest) {
  if (await isAuthorized(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in as staff to use this endpoint." }, { status: 401 });
  }
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/orders/:path*",
    "/products/:path*",
    "/preorders/:path*",
    "/analytics/:path*",
    "/settings/:path*",
    "/api/orders/:path*",
    "/api/products/:path*",
    "/api/preorders/:path*",
    "/api/settings/:path*",
  ],
};
