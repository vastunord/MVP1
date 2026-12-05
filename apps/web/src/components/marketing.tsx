import Link from "next/link";
import Image from "next/image";
import { messages, publicHref, type Locale } from "@/lib/i18n";
import { HomePhotoHero } from "./home-photo-hero";
import { CookieSettingsButton } from "./visitor-overlays";
import { PrivacyNotice } from "./privacy-notice";
import { TermsNotice } from "./terms-notice";
import { findKnowledge } from "@/lib/knowledge-results";
import { KnowledgeArticle } from "./knowledge-article";
import { StagingOffer } from "./staging-offer";
import { MarketingPages } from "./marketing-pages";
import { VisualStudy } from "./visual-study";
import { visualStudy } from "@/lib/visual-studies";
import { newsletterAvailable } from "@/server/newsletter-runtime";
import { Gallery } from "./workspace-gallery";
import { PublishedRenders } from "./published-renders";
import { journalOrigin } from "@/server/journal";
import { MarketingFaq } from "./marketing-faq";
import { FaqMark } from "./faq-mark";
import { homePanelHref } from "@/lib/homepage-surface";
import { publicOrigin } from "@/lib/public-index";
import { billingMerchant } from "@/lib/billing-merchant";
import "./marketing-v5.css";

export const publicPages = [
  "features",
  "virtual-staging",
  "faq",
  "gallery",
  "about",
  "resources",
  "contact",
  "privacy",
  "terms",
  "login",
  "signup",
  "forgot-password",
  "reset-password",
  "verify-email",
  "onboarding",
] as const;

export function Marketing({
  locale,
  page = "",
  contactTopic,
  authReady = false,
  signedIn = false,
  renderOnly = false,
}: {
  locale: Locale;
  page?: string;
  contactTopic?: string | string[];
  authReady?: boolean;
  signedIn?: boolean;
  renderOnly?: boolean;
}) {
  const study = page.startsWith("resources/") ? visualStudy(page.slice(10), locale) : undefined;
  return (
    <main id="main" className="mk-site">
      {!page && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({
        "@context":"https://schema.org","@type":"Organization",name:"VastuNord",
        legalName:billingMerchant.legalName,url:publicOrigin,email:billingMerchant.supportEmail,
        logo:publicOrigin+"/brand/vastunord-primary-olive.svg",
      }).replace(/</g,"\\u003c")}}/>}
      {page === "gallery" ? (
        <div className="mk-wrap vn-public-gallery"><Gallery locale={locale} publicCollection /><StagingOffer locale={locale} compact/><PublishedRenders en={locale==="en"}/></div>
      ) : page === "virtual-staging" ? (
        <div className="mk-wrap"><StagingOffer locale={locale}/></div>
      ) : page === "faq" ? (
        <MarketingFaq locale={locale}/>
      ) : page === "privacy" ? (
        <PrivacyNotice locale={locale} newsletterEnabled={newsletterAvailable()} />
      ) : page === "terms" ? (
        <TermsNotice locale={locale} />
      ) : study ? (
        <VisualStudy study={study} locale={locale} />
      ) : page.startsWith("resources/") ? (
        <KnowledgeArticle locale={locale} page={page}/>
      ) : page ? (
        <>
          <MarketingPages locale={locale} page={page} authReady={authReady} contactTopic={contactTopic} newsletter={page === "contact" && newsletterAvailable()}
            knowledge={page === "resources" ? findKnowledge(locale,{query:"",topic:-1,page:0}) : undefined} />
          {page === "resources" && journalOrigin(process.env) && <div className="mk-wrap"><Link className="mk-action" href={publicHref("/resources/journal",locale)}>{locale==="en"?"Read the editorial journal":"Les tidsskriftet"} <span aria-hidden="true">↗</span></Link></div>}
        </>
      ) : (
        <HomePhotoHero locale={locale} signedIn={signedIn} footer={<Footer locale={locale} compact renderOnly={renderOnly} />} />
      )}
    </main>
  );
}

export function Footer({ locale, compact = false, renderOnly = false }: { locale: Locale; compact?: boolean; renderOnly?: boolean }) {
  const t = messages(locale);
  const links = [
    [locale === "en" ? "Gallery" : "Galleri", publicHref("/gallery", locale)],
    [t.about, publicHref("/about", locale)],
    [t.resources, publicHref("/resources", locale)],
    [t.contact, publicHref("/contact", locale)],
  ];
  const company = <address>{billingMerchant.legalName} · {locale === "en" ? "Company no." : "Org.nr."} {billingMerchant.registrationNumber}
    <br/><a href={"mailto:" + billingMerchant.supportEmail}>{billingMerchant.supportEmail}</a>
    <br/>{billingMerchant.addressLines.slice(0, -1).join(", ")}</address>;
  return (
    <footer className={compact ? "mk-footer home-footer" : "mk-footer"} role={compact ? "contentinfo" : undefined}>
      <div className="mk-wrap">
        {!compact && !renderOnly && <div className="mk-footer-main">
          <div>
            <Image
              unoptimized
              src="/brand/vastunord-primary-ivory.svg"
              width={217}
              height={20}
              alt="VastuNord"
            />
            <p>{t.foot}</p>
          </div>
          <div>{company}</div>
          <nav aria-label={locale === "en" ? "Footer" : "Bunnmeny"}>
            {links.map(([name,url]) => <Link href={url} key={url}>{name}</Link>)}
            <Link href={publicHref("/faq",locale)}><FaqMark/> FAQs</Link>
          </nav>
        </div>}
        <div className="vn-footer-privacy">
          {(compact || renderOnly) && <a href={renderOnly ? homePanelHref("faq",locale) : publicHref("/faq",locale)}><FaqMark/> FAQs</a>}
          <a href={renderOnly ? homePanelHref("terms",locale) : publicHref("/terms",locale)}>{locale === "en" ? "Terms of use" : "Bruksvilkår"}</a>
          <a href={renderOnly ? homePanelHref("privacy",locale) : publicHref("/privacy",locale)}>{locale === "en" ? "Privacy and cookies" : "Personvern og informasjonskapsler"}</a>
          <CookieSettingsButton locale={locale} />
        </div>
        {!compact && !renderOnly && <small>{locale === "en"
          ? "Images and AI suggestions illustrate design ideas. Verify dimensions, costs and safety with a qualified professional."
          : "Bilder og AI-forslag illustrerer designideer. Avklar mål, kostnader og sikkerhet med fagfolk."}</small>}
      </div>
    </footer>
  );
}
