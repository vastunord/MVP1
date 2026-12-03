import Link from "next/link";
import { GuestDownload } from "@/components/guest-download";
import { Footer } from "@/components/marketing";
import { Header, type Theme } from "@/components/header";
import { homepageOnly } from "@/lib/homepage-surface";
import { headers, cookies } from "next/headers";

export const metadata = {
  title: "Studio",
  robots: { index: false, follow: false, noimageindex: true, noarchive: true },
  referrer: "no-referrer" as const,
};

export default async function GuestResult() {
  const locale = (await headers()).get("x-vn-locale") === "en" ? "en" : "nb-NO";
  const preferredTheme = (await cookies()).get("vn-theme")?.value;
  const theme: Theme = preferredTheme === "dark" || preferredTheme === "light" ? preferredTheme : "system";
  const en = locale === "en";
  return (
    <>
      <Header locale={locale} theme={theme} renderOnly={homepageOnly()} />
      <main className="vn-result-page" id="main">
        <p className="vn-result-lead">VastuNord Studio</p>
        <h1>{en ? "Your private renders" : "Dine private bilder"}</h1>
        <GuestDownload en={en} />
        <Link className="vn-result-back" href={en ? "/en" : "/"} prefetch={false}>{en ? "Back to VastuNord" : "Tilbake til VastuNord"}</Link>
      </main>
      <Footer locale={locale} renderOnly={homepageOnly()} />
    </>
  );
}
