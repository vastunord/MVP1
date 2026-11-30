import type { Locale } from "@/lib/i18n";
import { Action, Closing, Photo, Section } from "./marketing-elements";
import { HomeComparisonRotation } from "./home-comparison-rotation";
import { HomePhotoHero } from "./home-photo-hero";
import { MarketingFaq } from "./marketing-faq";
export function MarketingHome({
  locale,
  uploadsEnabled,
}: {
  locale: Locale;
  uploadsEnabled: boolean;
}) {
  const en = locale === "en";
  const t = (nb: string, english: string) => (en ? english : nb);
  return (
    <>
      <HomePhotoHero locale={locale} uploadsEnabled={uploadsEnabled} />
      <Section>
        <div className="mk-split">
          <div>
            <p className="mk-label">
              {t("Muligheten", "The possibility")}
            </p>
            <h2>
              {t(
                "Det vanskeligste er å se hva som er mulig.",
                "The hardest part isn’t creating. It’s seeing what’s possible.",
              )}
            </h2>
            <p>
              {t(
                "Ett rom kan romme mange ideer. Se hvordan en liten endring i lys eller fargetone oppleves, før du velger retning.",
                "One room can hold many ideas. See how a small shift in light or colour feels before choosing a direction.",
              )}
            </p>
            <Action href="/app/">
              {t("Åpne Studio", "Open Studio")}
            </Action>
          </div>
          <div className="possibility-comparison"><HomeComparisonRotation locale={locale}/></div>
        </div>
      </Section>

      <Section id="from-photo">
        <div className="home-process">
          <h2>{t("Fra romfoto til et nytt uttrykk", "From a room photo to a new direction")}</h2>
          <ol>
            <li><Photo name="editorial/tour-living" alt={t("Stue med sofa og sitteplass", "A living room seating area")} /><strong>{t("Velg et bilde", "Choose a photo")}</strong><p>{t("Lagre originalen i ditt private prosjekt.", "Save the original in your private project.")}</p></li>
            <li><Photo name="editorial/tour-kitchen" alt={t("Kjøkken med skap og arbeidsflater", "Kitchen cabinetry and work surfaces")} /><strong>{t("Beskriv endringen", "Describe the change")}</strong><p>{t("Velg stil, lys og materialer du vil utforske.", "Choose the style, light and materials you want to explore.")}</p></li>
            <li><Photo name="editorial/tour-bedroom" alt={t("Soverom med tekstiler og belysning", "Bedroom furnishings and lighting")} /><strong>{t("Sammenlign resultatet", "Compare the result")}</strong><p>{t("Se over bruken før du starter. Åpne det lagrede forslaget igjen fra prosjektet.", "Review the allowance before rendering. Reopen the saved design from your project.")}</p></li>
          </ol>
          <Action href="/app/tools/room-reimagination">{t("Åpne Studio", "Open Studio")}</Action>
        </div>
      </Section>
      <MarketingFaq locale={locale} embedded />
      <Closing
        photo="home-close"
        locale={locale}
        title={t(
          "Begynn med en idé. Se hvor den tar deg.",
          "Start with an idea. See where it takes you.",
        )}
      />
    </>
  );
}
