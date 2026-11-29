import { NextRequest, NextResponse } from "next/server";

// Local visual fixture only: give its root layout the same theme/locale inputs
// used by Production. No account, credential or provider action is performed.
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  const theme = request.nextUrl.searchParams.get("theme");
  headers.set(
    "x-fixture-theme",
    theme === "dark" || theme === "system" ? theme : "light",
  );
  headers.set(
    "x-fixture-locale",
    request.nextUrl.searchParams.get("lang") === "en" ? "en" : "nb-NO",
  );
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/personal", "/responsive", "/studio", "/prana"] };
