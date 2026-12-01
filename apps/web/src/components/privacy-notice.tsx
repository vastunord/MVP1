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
          "Slik behandler Vastu Nord opplysninger når du bruker nettstedet.",
          "Here is how Vastu Nord handles information when you use this website.",
        )}
      </p>
      <section className="privacy-summary">
        <h2>{t("Dette skjer med bildet ditt", "What happens to your photo")}</h2>
        <ul>
          <li>{t("Bildene dine er private i Studio. Som gjest får du et eget arbeidsområde i nettleserøkten.", "Your Studio photos are private. As a guest, you have a workspace specific to your browser session.")}</li>
          <li>{t("Når du godkjenner behandling og starter en generering, sendes det valgte bildet, referansene og beskrivelsen til MNML.", "When you consent and start a render, MNML receives the selected photo, references and brief.")}</li>
          <li>{t("Det lagrede resultatet er privat. Publisering krever et eget valg fra deg.", "Your saved result is private. Publication requires a separate choice from you.")}</li>
          <li>{t("Når du ber om bilder på e-post, får du en tidsbegrenset lenke til resultater fra økten med Vastu Nords vannmerke. Alle som har lenken, kan åpne disse bildene.", "If you request your images by email, you receive an expiring link to watermarked results from your session. Anyone who has the link can open those images.")}</li>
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
            "Bruk den runde knappen med informasjonskapselen nederst til venstre, eller velg «Innstillinger for informasjonskapsler» i bunnteksten, for å endre valgene dine. Du kan også slette lagrede nettstedsdata i nettleseren.",
            "Use the round cookie button at the bottom left or open Cookie settings in the footer to change your choices. You can also clear stored site data in your browser.",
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
        <h2>Prana</h2>
        <p>{t("Prana og forbedring av tekst deler time- og døgnkvoter. Vi bruker kortvarige, nøkkelbaserte koder for nettverksadresse og innlogget konto i et privat lager. Kvoteposten inneholder verken rå adresser eller samtaletekst, og neste aktive UTC-døgn erstatter det forrige.", "Prana and brief improvement share hourly and daily limits. We use short-lived keyed codes for the network address and signed-in account in private storage. The quota record contains neither raw addresses nor conversation text. The next active UTC day replaces the previous one.")}</p>
        <p>{t("Når du ber Prana om hjelp, sendes teksten og relevante meldinger fra samtalen til Azure OpenAI. Unngå adresser og andre personopplysninger. Utvekslingen vises midlertidig i appen. Vastu Nord lagrer ingen samtalehistorikk i appdatabasen.", "When you ask Prana for help, your text and relevant conversation turns go to Azure OpenAI. Leave out addresses and other personal details. The exchange is displayed temporarily. Vastu Nord does not save a conversation history in its database.")}</p>
      </section>
      <section>
        <h2>{t("Bilder, film og favoritter", "Images, films and favourites")}</h2>
        <p>{t("Favorittene dine i galleriet lagres i denne nettleseren. Du kan fjerne dem med hjerteknappen. Hvis du velger å spille en redaksjonell film fra YouTube, kobler nettleseren seg til YouTube når du trykker på knappen.", "Gallery favourites are saved in this browser. Select the heart again to remove a favourite. If you choose to load an editorial film from YouTube, your browser connects to YouTube when you press the play button.")}</p>
        <p>{t("Der generering er aktivert, kan du velge å sende prosjektbildet, referansebilder og instruksjonen til MNML. Du må godkjenne overføringen før du starter. Et resultat lagres i det private prosjektet først når lagringen er fullført; ved feil kan et lagret resultat mangle. Bruk bare bilder du har rett til å sende.", "Where rendering is available, you can choose to send your project photo, selected reference images and design brief to MNML. You must confirm this transfer before starting. A result is saved to the private project only after storage completes; a failure may leave no saved result. Use only images you have permission to share with the provider.")}</p>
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
        <p>{t("Vastu Nord drives av", "Vastu Nord is operated by")} {billingMerchant.legalName} ({t("org.nr.", "organisation number")} {billingMerchant.registrationNumber}).</p>
        <p>
          {t(
            "Du kan kontakte Vastu Nord om lagrede opplysninger eller be om innsyn, retting eller sletting.",
            "Contact Vastu Nord about information held about you or to request access, correction or deletion.",
          )}{" "}
          <a href={publicHref("/contact", locale) + "#contact-form"}>{t("Åpne kontaktskjemaet", "Open the contact form")}</a>
        </p>
        <p>{t("Du kan trekke tilbake samtykke og be oss vurdere begrensning av behandling. Hvis du mener at opplysningene dine er behandlet ulovlig, kan du klage til Datatilsynet.", "You can withdraw consent and request a restriction on processing. If you believe your data has been handled unlawfully, you can complain to the Norwegian Data Protection Authority.")} <a href={locale === "en" ? "https://www.datatilsynet.no/en/about-us/contact-us/how-to-complain-to-the-norwegian-dpa/" : "https://www.datatilsynet.no/om-datatilsynet/kontakt-oss/klage-til-datatilsynet/"}>{t("Klage til Datatilsynet", "How to make a complaint")}</a></p>
      </section>
    </article>
  );
}
