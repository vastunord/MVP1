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
        <div className="possibility-story">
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
              {t("Prøv Studio gratis", "Try Studio for free")}
            </Action>
          </div>
          <div className="possibility-comparison"><HomeComparisonRotation locale={locale}/></div>
        </div>
      </Section>

      <Section id="from-photo">
        <div className="home-process">
          <div className="story-heading"><h2>{t("Fra romfoto til et nytt uttrykk", "From a room photo to a new direction")}</h2>
          <Action href="/app/tools/room-reimagination">{t("Prøv Studio gratis", "Try Studio for free")}</Action></div>
          <ol>
            <li><Photo name="editorial/tour-living" alt={t("Stue med sofa og sitteplass", "A living room seating area")} /><strong>{t("Velg et bilde", "Choose a photo")}</strong><p>{t("Bruk et bilde du har rett til å dele med Studio.", "Start with a room photo you have permission to use.")}</p></li>
            <li><Photo name="editorial/tour-kitchen" alt={t("Kjøkken med skap og arbeidsflater", "Kitchen cabinetry and work surfaces")} /><strong>{t("Beskriv endringen", "Describe the change")}</strong><p>{t("Velg stil, lys og materialer du vil utforske.", "Choose the style, light and materials you want to explore.")}</p></li>
            <li><Photo name="editorial/tour-bedroom" alt={t("Soverom med tekstiler og belysning", "Bedroom furnishings and lighting")} /><strong>{t("Sammenlign resultatet", "Compare the result")}</strong><p>{t("Se originalen og forslaget ved siden av hverandre før du snakker med en fagperson.", "Compare the proposal with your original before discussing the work with a local professional.")}</p></li>
          </ol>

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
