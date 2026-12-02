import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { PageArrival } from "@/components/page-arrival";
import { AmbientBackground } from "@/components/ambient-background";
import { VisitorExperience } from "@/components/visitor-overlays";
import { newsletterAvailable } from "@/server/newsletter-runtime";
import { pranaSettings } from "@/server/prana";
import "./globals.css";
import "./glass.css";
import "./olive-refinement.css";
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};
export const metadata: Metadata = {
  title: { default: "Vastu Nord", template: "%s · Vastu Nord" },
  description: "Studio · Vastu Nord",
  robots: { index: false, follow: false },
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = (await headers()).get("x-vn-locale") === "en" ? "en" : "nb-NO";
  const value = (await cookies()).get("vn-theme")?.value;
  const theme = value === "dark" || value === "light" ? value : "system";
  return (
    <html lang={lang} data-theme={theme}>
      <head><link rel="preload" href="/fonts/inter/InterVariable-latin.e71cee25f85a.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /></head>
      <body>
        <VisitorExperience
          initialLocale={lang}
          newsletterEnabled={newsletterAvailable()}
          pranaEnabled={Boolean(pranaSettings(process.env))}
          filmId={/^[A-Za-z0-9_-]{11}$/.test(process.env.PRANA_FILM_VIDEO_ID || "") ? process.env.PRANA_FILM_VIDEO_ID : undefined}
        >
          <AmbientBackground />
          <PageArrival />
          {children}
        </VisitorExperience>
      </body>
    </html>
  );
}
