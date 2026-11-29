import { headers } from "next/headers";
import "@/app/globals.css";
import "@/app/glass.css";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const requestHeaders = await headers();
  const value = requestHeaders.get("x-fixture-theme");
  const theme = value === "dark" || value === "system" ? value : "light";
  const locale =
    requestHeaders.get("x-fixture-locale") === "nb-NO" ? "nb-NO" : "en";
  return (
    <html lang={locale} data-theme={theme}>
      <body>{children}</body>
    </html>
  );
}
