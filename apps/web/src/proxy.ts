import { NextRequest, NextResponse } from "next/server";
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const locale =
    path === "/en" || path.startsWith("/en/")
      ? "en"
      : path === "/app" || path.startsWith("/app/")
        ? request.cookies.get("vn-locale")?.value === "en"
          ? "en"
          : "nb-NO"
        : "nb-NO";
  const headers = new Headers(request.headers);
  headers.set("x-vn-locale", locale);
  const response = NextResponse.next({ request: { headers } });
  // Persist the language of a real public page visit before an immediate Studio navigation.
  if (request.method === "GET" && request.headers.get("sec-fetch-dest") === "document" &&
      !/^\/(app|api)(\/|$)/.test(path) && !path.includes(".") &&
      request.cookies.get("vn-locale")?.value !== locale) {
    response.cookies.set("vn-locale", locale, {path:"/", maxAge:31536000, sameSite:"lax"});
  }
  return response;
}
export const config = { matcher: ["/((?!_next|favicon.ico).*)"] };
