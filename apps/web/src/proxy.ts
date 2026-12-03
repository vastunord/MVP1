import { NextRequest, NextResponse } from "next/server";
import { canonicalAccountNavigation } from "./lib/auth-navigation";
import { homepageOnly, homepageRoute } from "./lib/homepage-surface";

export function proxy(request: NextRequest) {
  if (homepageOnly()) {
    const {pathname,searchParams}=request.nextUrl;
    const surface=homepageRoute(pathname,searchParams);
    if (surface==="hidden") return new NextResponse(null,{status:404,
      headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
    if (typeof surface==="object") {
      const target=request.nextUrl.clone();
      target.pathname=surface.home;
      target.search="";
      if (surface.panel==="contact") for (const key of ["topic","source","render"]) {
        const value=searchParams.get(key);
        if (value) target.searchParams.set(key,value);
      }
      target.hash=surface.panel;
      const response=NextResponse.redirect(target,307);
      response.headers.set("Cache-Control","private, no-store");
      return response;
    }
  }
  const canonical = canonicalAccountNavigation(request.nextUrl, request.method);
  if (canonical) {
    const response = NextResponse.redirect(canonical, 307);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }
  const path = request.nextUrl.pathname;
  const privateResult = /^\/(?:en\/)?guest-result(?:\/manage)?\/?$/.test(path);
  const preferred = request.cookies.get("vn-locale")?.value;
  const resultLanguage = privateResult ? request.nextUrl.searchParams.get("lang") : null;
  const saved = resultLanguage === "en" || resultLanguage === "nb" || resultLanguage === "nb-NO"
    ? resultLanguage : preferred;
  const workspace = path === "/app" || path.startsWith("/app/");
  const locale = path === "/en" || path.startsWith("/en/") ||
    ((workspace || privateResult) && saved === "en") ? "en" : "nb-NO";
  const headers = new Headers(request.headers);
  headers.set("x-vn-locale", locale);
  const response = NextResponse.next({ request: { headers } });
  if (privateResult) {
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noimageindex, noarchive");
  }
  // Persist the language of a real public page visit before an immediate Studio navigation.
  if (request.method === "GET" && request.headers.get("sec-fetch-dest") === "document" &&
      !privateResult && !/^\/(app|api)(\/|$)/.test(path) && !path.includes(".") &&
      request.cookies.get("vn-locale")?.value !== locale) {
    response.cookies.set("vn-locale", locale, {path:"/", maxAge:31536000, sameSite:"lax"});
  }
  return response;
}
export const config = { matcher: ["/((?!_next|favicon.ico).*)"] };
