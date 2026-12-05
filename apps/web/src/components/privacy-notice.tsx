import { publicHref, type Locale } from "@/lib/i18n";
import { billingMerchant } from "@/lib/billing-merchant";
import "./privacy-notice.css";

export const privacyTitle = (locale: Locale) =>
  locale === "en" ? "Privacy and cookies" : "Personvern og informasjonskapsler";

export function PrivacyNotice({ locale, newsletterEnabled }: { locale: Locale; newsletterEnabled: boolean }) {
  const t = (nb: string, en: string) => (locale === "en" ? en : nb);
  return (
    <article className="vn-privacy">
      <h1>{privacyTitle(locale)}</h1>
      <p>
        {t(
          "Slik behandler VastuNord opplysninger når du bruker nettstedet.",
          "Here is how VastuNord handles information when you use this website.",
        )}
      </p>
      <section className="privacy-summary">
        <h2>{t("Dette skjer med bildet ditt", "What happens to your photo")}</h2>
        <ul>
          <li>{t("Bildene dine er private i Studio. Som gjest får du et eget arbeidsområde i nettleserøkten.", "Your Studio photos are private. As a guest, you have a workspace specific to your browser session.")}</li>
          <li>{t("Når du godkjenner behandling og starter en generering, sendes det valgte bildet, referansene og beskrivelsen til bildegenereringstjenesten.", "When you consent and start a render, the image generation provider receives the selected photo, references and brief.")}</li>
          <li>{t("Prosjektkrav lagres sammen med den private beskrivelsen. Når du åpner et tidligere resultat for å bearbeide det, kan du redigere kravene og velge å sende korte utdrag fra samme prosjekt til bildegenereringstjenesten.", "Project requirements are saved with your private brief. When you open an earlier result to rework it, you can edit those requirements and choose to send short excerpts from the same project to the image generation provider.")}</li>
          <li>{t("Det lagrede resultatet er privat. Publisering krever et eget valg fra deg.", "Your saved result is private. Publication requires a separate choice from you.")}</li>
          <li>{t("Når en gjestegenerering er ferdig, får du en tidsbegrenset lenke på den bekreftede e-postadressen til resultater fra økten med VastuNords vannmerke. Alle som har lenken, kan åpne katalogen. E-posten inneholder forhåndsvisninger. En videresendt e-post eller nedlastet katalog kan fortsatt leses etter at lenken utløper.", "After a guest render completes, your verified address receives an expiring link to watermarked results from your session. Anyone who has the link can open the catalogue. The email includes previews. A forwarded email or downloaded catalogue can remain readable after the link expires.")}</li>
          <li>{t("Vi bruker den bekreftede e-postadressen til levering, til å håndtere gratis genereringer og til å følge opp forespørsler om flere bilder. Den private rapporten knytter aktiviteten til en kundereferanse. Ansvarlige medarbeidere kan se e-post, nettleser, enhetskategori, maskert nettverk og jobbstatus i opptil 30 dager. Vi bruker maskert nettverksaktivitet til å begrense gjentatt misbruk.", "We use your verified email to deliver results, manage the free render allowance and follow up on requests for more renders. The private report links render activity to a customer reference. Authorised staff can see the address, browser family, device category, masked network and job status for up to 30 days. We use masked network activity to limit repeated misuse.")}</li>
          <li>{t("For nye visualiseringer lagrer vi også en privat kopi uten vannmerke til bruk ved eventuell prosjektoppfølging. Den følger ikke med i e-postlenken.", "For new renders, we also retain a private unwatermarked copy for construction project follow-up. The email link gives access only to the watermarked version.")}</li>
        </ul>
        <a href={publicHref("/contact", locale) + "#contact-form"}>{t("Still et personvernspørsmål", "Ask a privacy question")}</a>
      </section>
      <section>
        <h2>{t("Valg på enheten din", "Choices on your device")}</h2>
        <p>
          {t(
            "Nettleseren husker språk, utseende og personvernvalg. Samtykkevalget omfatter tidspunkt, versjon og hvilke kategorier du har valgt. Vi husker også om du har lukket nyhetsbrevinvitasjonen, slik at den ikke avbryter deg igjen.",
            "Your browser remembers your language, appearance and privacy choices. Your consent record includes the time, policy version and categories selected. We also remember whether you closed the newsletter invitation so it does not interrupt you again.",
          )}
        </p>
        <p>
          {t(
            "Velg «Innstillinger for informasjonskapsler» i bunnteksten, for å endre valgene dine. Du kan også slette lagrede nettstedsdata i nettleseren.",
            "Open Cookie settings in the footer to change your choices. You can also clear stored site data in your browser.",
          )}
        </p>
      </section>
      <section>
        <h2>{t("Statistikk og markedsføring", "Statistics and marketing")}</h2>
        <p>{t("Når du endrer valget, forsøker vi å registrere en separat kvittering med formål, versjon og tidspunkt. Kvitteringen inneholder ingen konto-ID eller IP-adresse. Det lokale valget gjelder også dersom kvitteringen ikke kan registreres.", "When you change your choice, we try to record a separate receipt with its purposes, version and time. The receipt contains no account ID or IP address. Your local choice applies even if the receipt cannot be saved.")}</p>
        <p>
          {t(
            "Begge kategoriene er av inntil du selv velger dem. Nettstedet bruker ingen valgfrie analyseverktøy, sporingspiksler eller annonseskript. Du har tilgang til de samme sidene uansett hva du velger.",
            "Both categories start off until you choose them. The site uses no optional analytics tools, tracking pixels or advertising scripts. You can browse the same pages with either choice.",
          )}
        </p>
      </section>
      <section>
        <h2>{t("Levering av nettsiden", "Delivering the site")}</h2>
        <p>
          {t(
            "Vercel leverer sidene, bildene og skrifttypene fra nettstedet vårt. Ved slike forespørsler mottar Vercel tekniske opplysninger, blant annet IP-adressen din.",
            "Vercel delivers the pages, images and fonts from our website. Vercel receives technical information, including your IP address, when serving these requests.",
          )}
        </p>
      </section>
      <section>
        <h2>Prāṇa</h2>
        <p>{t("Prāṇa og forbedring av tekst deler time- og døgnkvoter. Vi bruker kortvarige, nøkkelbaserte koder for nettverksadresse og innlogget konto i et privat lager. Kvoteposten inneholder verken rå adresser eller samtaletekst, og neste aktive UTC-døgn erstatter det forrige.", "Prāṇa and brief improvement share hourly and daily limits. We use short-lived keyed codes for the network address and signed-in account in private storage. The quota record contains neither raw addresses nor conversation text. The next active UTC day replaces the previous one.")}</p>
        <p>{t("Når du ber Prāṇa om hjelp, sendes teksten og relevante meldinger fra samtalen til GroqCloud. Unngå adresser og andre personopplysninger. Utvekslingen vises midlertidig i appen. Vi registrerer en anonym samtalereferanse, språk og antall svar i opptil 30 dager. Bruksrapporten inneholder ingen meldingstekst.", "When you ask Prāṇa for help, your text and relevant conversation turns go to GroqCloud. Leave out addresses and other personal details. The exchange is displayed temporarily. We record an anonymous conversation reference, language and number of replies for up to 30 days. The usage report contains no message text.")}</p>
      </section>
      <section>
        <h2>{t("Bilder, film og favoritter", "Images, films and favourites")}</h2>
        <p>{t("Favorittene dine i galleriet lagres i denne nettleseren. Du kan fjerne dem med hjerteknappen. Hvis du velger å spille en redaksjonell film fra YouTube, kobler nettleseren seg til YouTube når du trykker på knappen.", "Gallery favourites are saved in this browser. Select the heart again to remove a favourite. If you choose to load an editorial film from YouTube, your browser connects to YouTube when you press the play button.")}</p>
        <p>{t("Der generering er aktivert, kan du velge å sende prosjektbildet, referansebilder og instruksjonen til bildegenereringstjenesten. Du må godkjenne overføringen før du starter. Et resultat lagres i det private prosjektet først når lagringen er fullført; ved feil kan et lagret resultat mangle. Bruk bare bilder du har rett til å sende.", "Where rendering is available, you can choose to send your project photo, selected reference images and design brief to the image generation provider. You must confirm this transfer before starting. A result is saved to the private project only after storage completes; a failure may leave no saved result. Use only images you have permission to share with the provider.")}</p>
      </section>
      <section>
        <h2>{t("Nyhetsbrev", "Newsletter")}</h2>
        <p>
          {t(
            "Påmelding krever et eget valg og bekreftelse per e-post der tjenesten er aktiv. Listen bruker e-postadressen, språket, samtykketidspunktet og status for bekreftelse eller avmelding. Du kan melde deg av via lenken i e-posten. Dette er uavhengig av personvernvalgene dine og av om du bruker Studio.",
            "Where signup is available, joining requires separate consent and email confirmation. The list uses your email address, language, consent time and confirmation or withdrawal status. You can unsubscribe through the email link. This is independent of your cookie choices and use of Studio.",
          )}
        </p>
        <p>
          {t(
            newsletterEnabled ? "Bruk nyhetsbrevfanen for å melde deg på." : "Påmelding til nyhetsbrevet er stengt her.",
            newsletterEnabled ? "Use the newsletter tab to subscribe." : "Newsletter signup is closed here.",
          )}
        </p>
      </section>
      <section>
        <h2>{t("Konto og privat lagring", "Accounts and private storage")}</h2>
        <p>{t("Der kontofunksjonene er åpne, brukes e-postadressen din til bekreftelse og gjenoppretting gjennom Resend. Neon lagrer kontoen, prosjektinformasjon og metadata om filer. Private bilder lagres i Vercel Blob. Et valg om offentlig galleri, Pinterest eller YouTube gjelder bare den valgte kanalen og krever redaksjonell godkjenning før publisering.", "Where accounts are enabled, your email address is used for verification and recovery through Resend. Neon stores account and project records and file metadata. Private images are kept in Vercel Blob. A choice to share with the public gallery, Pinterest or YouTube applies only to that destination and requires editorial approval before publication.")}</p>
      </section>
      <section>
        <h2>{t("Kontakt om personvern", "Privacy enquiries")}</h2>
        <p>{t("Kontaktskjemaet lagrer navnet, e-postadressen, eventuelt telefonnummer og meldingen i vår private supportinnboks. Resend varsler supportteamet. Påmelding til nyhetsbrevet er et eget valg.", "The contact form saves your name, email, optional phone number and message in our private support inbox. Resend notifies our support team. Newsletter signup is a separate choice.")}</p>
        <p>{t("VastuNord drives av", "VastuNord is operated by")} {billingMerchant.legalName} ({t("org.nr.", "organisation number")} {billingMerchant.registrationNumber}).
          <br/><a href={"mailto:" + billingMerchant.supportEmail}>{billingMerchant.supportEmail}</a></p>
        <p>
          {t(
            "Du kan kontakte VastuNord om lagrede opplysninger eller be om innsyn, retting eller sletting.",
            "Contact VastuNord about information held about you or to request access, correction or deletion.",
          )}{" "}
          <a href={publicHref("/contact", locale) + "#contact-form"}>{t("Åpne kontaktskjemaet", "Open the contact form")}</a>
        </p>
        <p>{t("Du kan trekke tilbake samtykke og be oss vurdere begrensning av behandling. Hvis du mener at opplysningene dine er behandlet ulovlig, kan du klage til Datatilsynet.", "You can withdraw consent and request a restriction on processing. If you believe your data has been handled unlawfully, you can complain to the Norwegian Data Protection Authority.")} <a href={locale === "en" ? "https://www.datatilsynet.no/en/about-us/contact-us/how-to-complain-to-the-norwegian-dpa/" : "https://www.datatilsynet.no/om-datatilsynet/kontakt-oss/klage-til-datatilsynet/"}>{t("Klage til Datatilsynet", "How to make a complaint")}</a></p>
      </section>
    </article>
  );
}
