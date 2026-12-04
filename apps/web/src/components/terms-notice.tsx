import Link from "next/link";
import { billingMerchant } from "@/lib/billing-merchant";
import { publicHref, type Locale } from "@/lib/i18n";
import { renderConsentText } from "@/lib/render-processing-consent";
import "./privacy-notice.css";

export function TermsNotice({ locale }: { locale: Locale }) {
  const t = (nb: string, en: string) => locale === "en" ? en : nb;
  return <article className="vn-privacy">
    <h1>{t("Bruksvilkår", "Terms of use")}</h1>
    <section id="render-processing">
      <h2>{t("Samtykke til bildegenerering", "Consent to render")}</h2>
      <p>{renderConsentText[locale]}</p>
      <p>{t("Prosjektkrav og valgte utdrag fra tidligere endringer i samme prosjekt følger forespørselen til bildegenereringstjenesten. Du kan endre kravene og velge om utdragene skal tas med før du godkjenner. Ikke legg inn navn, adresser eller andre personopplysninger.", "Project requirements and selected excerpts from earlier changes in the same project go to the image generation provider with the request. You can edit the requirements and choose whether to include excerpts before agreeing. Leave out names, addresses and other personal details.")}</p>
    </section>
    <section>
      <h2>{t("Bruk av Studio", "Using Studio")}</h2>
      <p>{t("I Studio kan du utforske rom, materialer og lys. Det er gratis å se de publiserte studiene. Eksempelprosjekter er illustrasjoner. Funksjoner som krever en konto eller en ekstern tjeneste kan være stengt.", "Use Studio to explore rooms, materials and light. Published studies are free to browse. Sample projects are illustrations. Features that require an account or an external service may be unavailable.")}</p>
    </section>
    <section>
      <h2>{t("Fra idé til byggeprosjekt", "From an idea to a building project")}</h2>
      <p>{t("Bilder, AI-svar og kostnadseksempler gir ideer. De kan vise feil mål, materialer eller løsninger. Kontroller mål på stedet. Før du bygger, kjøper eller endrer bærende konstruksjoner, må fagfolk vurdere sikkerhet, kostnader og nødvendige tillatelser.", "Images, AI suggestions and example budgets are for exploring ideas. They can depict incorrect dimensions, materials or construction details. Check measurements on site and obtain qualified advice on safety, costs and permits before building, purchasing or making structural changes.")}</p>
    </section>
    <section>
      <h2>{t("Bilder og rettigheter", "Images and permissions")}</h2>
      <p>{t("Nye konseptbilder fra Studio leveres med VastuNords vannmerke. Du kan be om en vurdering av en kopi uten vannmerke.", "New Studio concepts are delivered with a VastuNord watermark. You can request a review for an unmarked copy.")}{" "}<Link href={publicHref("/contact", locale) + "?topic=watermark#contact-form"}>{t("Kontakt oss om et bilde", "Ask about an image")}</Link></p>
      <p>{t("Bruk bare bilder og tekst du har rett til å bruke. Unngå personopplysninger og bilder av andre uten deres tillatelse. VastuNords logo, redaksjonelle bilder og eksempelmateriale krever tillatelse for gjenpublisering. Du beholder rettighetene du allerede har til eget materiale.", "Use images and text you have permission to use. Leave out personal details and photos of others without their permission. Obtain permission before republishing VastuNord branding, editorial images or illustrative material. You retain your existing rights in your own material.")}</p>
      <p>{t("Når deling er tilgjengelig, velger du separat om et bilde kan vurderes for galleriet eller en bestemt sosial kanal. Kontakt oss hvis du vil trekke tilbake en tillatelse, få et bilde vurdert for fjerning eller melde en rettighetsfeil.", "Where sharing is available, you choose separately whether an image may be considered for the gallery or a particular social channel. Contact us to withdraw permission, request removal or report a rights issue.")}</p>
    </section>
    <section>
      <h2>{t("Selger og kontakt", "Seller and contact")}</h2>
      <p>{billingMerchant.legalName} · {t("Organisasjonsnummer", "Organisation number")} {billingMerchant.registrationNumber}
        <br/><a href={"mailto:" + billingMerchant.supportEmail}>{billingMerchant.supportEmail}</a></p>
      <p>{billingMerchant.addressLines.slice(0, -1).join(", ")}, {new Intl.DisplayNames([locale], { type: "region" }).of(billingMerchant.countryCode)}</p>
      {!billingMerchant.vatRegistered && <p>{t("Selgeren er ikke registrert i Merverdiavgiftsregisteret og beregner ikke merverdiavgift.", "The seller is not registered for VAT and does not charge VAT.")}</p>}
      <p>{t("Spørsmål om betaling, bilder eller kontoen din?", "Questions about billing, images or your account?")} <Link href={publicHref("/contact", locale)}>{t("Kontakt VastuNord", "Contact VastuNord")}</Link></p>
      <p><Link href={publicHref("/privacy", locale)}>{t("Personvern og informasjonskapsler", "Privacy and cookies")}</Link></p>
    </section>
  </article>;
}
