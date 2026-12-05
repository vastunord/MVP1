import { notFound, redirect } from "next/navigation";
import { indexableSections, launchIndexableSections, publicIndexingEnabled, publicPageUrls } from "@/lib/public-index";
import { sitemapOrigin } from "@/server/discovery";
import { marketingResources } from "@/lib/marketing-resources";
import { visualStudy } from "@/lib/visual-studies";
import { Journal, readJournalEntry } from "@/components/journal";
import { journalOrigin } from "@/server/journal";
import { cookies, headers } from "next/headers";
import { getSessionCookie } from "better-auth/cookies";
import type { Metadata } from "next";
import { Header } from "@/components/header";
import { CookieNotice } from "@/components/visitor-overlays";
import { Marketing, Footer, publicPages } from "@/components/marketing";
import { AuthScreen } from "@/components/auth-screens";
import { privacyTitle } from "@/components/privacy-notice";
import { authReadiness, verifiedSessionUserId } from "@/server/auth-readiness";
import { messages, publicHref, type Locale, type MessageKey } from "@/lib/i18n";
import { studioAuthQuery } from "@/lib/studio-return";
import { homepageOnly } from "@/lib/homepage-surface";
type Props = { params: Promise<{ path?: string[] }>; searchParams: Promise<{page?:string | string[]; topic?:string | string[]; intent?:string | string[]; returnTo?:string | string[]}> };
function resolve(path: string[] = []) {
  const locale: Locale = path[0] === "en" ? "en" : "nb-NO";
  return { locale, segments: locale === "en" ? path.slice(1) : path };
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, segments } = resolve((await params).path);
  const renderOnly=homepageOnly();
  const page = segments[0];
  const t = messages(locale);
  const article =
    page === "resources" && segments.length === 2
      ? visualStudy(segments[1], locale) ?? marketingResources(locale).articles.find(
          (item) => item.id === segments[1],
        )
      : undefined;
  const journal = page === "resources" && segments[1] === "journal" && Boolean(journalOrigin(process.env));
  const journalArticle = journal && segments.length === 3 ? await readJournalEntry(segments[2],locale) : null;
  const alternateUrls = publicPageUrls("/" + segments.join("/"), sitemapOrigin(process.env));
  const descriptions: Record<string, [string, string]> = {
    home: ["Visualiser rommet du ser for deg med en beskrivelse og valgfrie referansebilder. Utforsk VastuNords arkitekturstudier og praktiske guider.", "Visualize the space you imagine with a brief and optional reference images. Explore VastuNord’s architectural studies and practical design guides."],
    resources: ["Les praktiske guider og utforsk illustrerte bildestudier om rom, materialer og lys.", "Read practical guides and explore illustrated studies of rooms, materials and light."],
    features: ["Oppdag arbeidsflyter for interiør, fasader og uterom i Studio.", "Discover Studio workflows for interiors, façades and outdoor spaces."],
    faq: ["Finn svar om bilder, rendring, prosjekter, personvern og betaling.", "Find answers about photos, rendering, projects, privacy and payment."],
    about: ["Les om VastuNord og Shenoy Gruppen i Asker.", "Meet VastuNord and its operator, Shenoy Gruppen in Asker."],
    "virtual-staging":["Se et illustrert før- og ettereksempel og lag fem private KI-konsepter gratis.","See an illustrated before-and-after example and create five free private AI concepts."],
    contact: ["Snakk med VastuNord om å gjøre ideene dine til virkelighet.", "Talk to VastuNord about bringing your ideas to life."],
    privacy: ["Se hvordan VastuNord behandler private bilder, kontodata og personvernvalg.", "Learn how VastuNord handles private images, account data and privacy choices."],
    terms: ["Les vilkårene for bruk av VastuNord og KI-genererte bilder.", "Read the terms for using VastuNord and AI-generated images."],
  };
  const index = publicIndexingEnabled(process.env) &&
    (segments.length <= 1 ? (renderOnly ? launchIndexableSections : indexableSections).some(section => section === (page || "")) : Boolean(article || journalArticle || (journal && segments.length===2)));
  const shareImage=article?.image ? "/reference/"+article.image+".webp" : page==="virtual-staging" ? "/media/hero/compact-living-after.webp" : "/media/signature/living-room-900.webp";
  return {
    openGraph: { title:article?.name ?? (locale==="en"?"VastuNord Architectural Visualisation":"VastuNord Arkitekturvisualisering"),
      description: article?.intro ?? descriptions[page||"home"]?.[locale==="en"?1:0],
      url:alternateUrls[locale],images:[{url:new URL(shareImage,alternateUrls[locale]).href}] },
    title: !page ? { absolute: locale === "en" ? "VastuNord · Architectural visualisation" : "VastuNord · Arkitekturvisualisering" } :
      journalArticle?.title ?? article?.name ?? (journal ? (locale==="en"?"Journal":"Tidsskrift") : undefined) ??
      (page === "virtual-staging" ? (locale==="en"?"Virtual staging":"Virtuell boligstyling") : page === "gallery" ? (locale === "en" ? "Gallery" : "Galleri") : page === "privacy" ? privacyTitle(locale) : page && page in t ? t[page as MessageKey] : "VastuNord"),
    description: journalArticle?.summary ?? article?.intro ?? (page === "gallery"
      ? (locale === "en" ? "Browse VastuNord’s architectural studies by subject and view the photographs in detail." : "Bla i VastuNords arkitekturstudier etter motiv og se bildene i detalj.")
      : descriptions[page || "home"]?.[locale === "en" ? 1 : 0] ?? t.intro),
    alternates: {
      canonical: alternateUrls[locale],
      languages: alternateUrls,
    },
    robots: { index, follow: index },
  };
}
export default async function Page({ params, searchParams }: Props) {
  const { locale, segments } = resolve((await params).path);
  const renderOnly=homepageOnly();
  if (segments.join("/") === "solutions/living-room-design")
    redirect(publicHref("/features", locale));
  if (segments.join("/") === "pricing")
    redirect(publicHref("/contact", locale) + "?topic=partnership#contact-form");
  const journal = segments[0]==="resources" && segments[1]==="journal" && segments.length<=3 && Boolean(journalOrigin(process.env));
  const pageNumber = journal ? Number((await searchParams).page ?? 1) : 1;
  if (!Number.isSafeInteger(pageNumber) || pageNumber<1 || pageNumber>10000) notFound();
  const supportedArticle =
    segments.length === 2 &&
    segments[0] === "resources" &&
    (Boolean(visualStudy(segments[1], locale)) ||
      marketingResources(locale).articles.some((item) => item.id === segments[1]));
  if (
    (segments.length > 1 && !supportedArticle && !journal) ||
    (segments[0] &&
      !publicPages.includes(segments[0] as (typeof publicPages)[number]))
  )
    notFound();
  const pref = (await cookies()).get("vn-theme")?.value;
  const theme = pref === "light" || pref === "dark" ? pref : "system";
  const authState = authReadiness();
  const authPages = [
    "login",
    "signup",
    "forgot-password",
    "reset-password",
    "verify-email",
    "onboarding",
  ] as const;
  const authPage =
    segments[0] && authPages.includes(segments[0] as (typeof authPages)[number])
      ? (segments[0] as (typeof authPages)[number])
      : null;
  let signedIn = false;
  if (authState.ready) {
    const requestHeaders = await headers();
    if (getSessionCookie(requestHeaders)) {
      const { auth } = await import("@/server/auth");
      const session = await auth.api.getSession({ headers: requestHeaders });
      signedIn = Boolean(verifiedSessionUserId(session));
    }
    if (authPage === "onboarding" && !signedIn) {
      const requested = await searchParams;
      const intent = studioAuthQuery(requested.intent === "room-upload", requested.returnTo);
      redirect(publicHref("/login", locale) + (intent ? "?" + intent : ""));
    }
  }
  return (
    <>
      <Header
        locale={locale}
        theme={theme}
        authReady={authState.ready}
        signedIn={signedIn}
        home={segments.length === 0}
        renderOnly={renderOnly}
      />
      <CookieNotice locale={locale} />
      {journal ? <main id="main" className="mk-site"><Journal locale={locale} slug={segments[2]} page={pageNumber}/></main> : authPage ? (
        <AuthScreen
          locale={locale}
          mode={authPage}
          enabled={authState.ready}
          providers={authState.providers}
          operatorOnly={renderOnly}
        />
      ) : (
        <Marketing
          locale={locale}
          contactTopic={segments.join("/") === "contact" ? (await searchParams).topic : undefined}
          page={segments.join("/")}
          authReady={authState.ready}
          signedIn={signedIn}
          renderOnly={renderOnly}
        />
      )}
      {segments.length > 0 && (!authPage || !renderOnly) && <Footer locale={locale} renderOnly={renderOnly} />}
    </>
  );
}
