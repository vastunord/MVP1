import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import { Action, Closing, Section } from "./marketing-elements";
import { TransformationReveal } from "./transformation-reveal";
import { signaturePair } from "@/lib/signature-pair";
import { HomePhotoHero } from "./home-photo-hero";
import { MarketingStudies, FaqLink } from "./marketing-studies";

const directions = [
  {
    tool: "room-reimagination",
    no: "Gi rommet ny form",
    en: "Reimagine a room",
    symbol: "⌂",
  },
  {
    tool: "lighting-reimagination",
    no: "Endre lyset i rommet",
    en: "Change the lighting",
    symbol: "☼",
  },
  {
    tool: "material-refinement",
    no: "Prøv nye materialer",
    en: "Explore materials",
    symbol: "◈",
  },
  {
    tool: "furniture-refresh",
    no: "Forny møblene",
    en: "Refresh the furniture",
    symbol: "⌗",
  },
] as const;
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
          <div className="possibility-comparison"><TransformationReveal pair={signaturePair(en)} locale={locale}/></div>
        </div>
      </Section>

      <Section id="from-photo">
        <div className="home-process">
          <h2>{t("Fra romfoto til et nytt uttrykk", "From a room photo to a new direction")}</h2>
          <ol>
            <li><strong>{t("Velg et bilde", "Choose a photo")}</strong><p>{t("Lagre originalen i ditt private prosjekt.", "Save the original in your private project.")}</p></li>
            <li><strong>{t("Beskriv endringen", "Describe the change")}</strong><p>{t("Velg stil, lys og materialer du vil utforske.", "Choose the style, light and materials you want to explore.")}</p></li>
            <li><strong>{t("Sammenlign resultatet", "Compare the result")}</strong><p>{t("Se over bruken før du starter. Åpne det lagrede forslaget igjen fra prosjektet.", "Review the allowance before rendering. Reopen the saved design from your project.")}</p></li>
          </ol>
          <Action href="/app/tools/room-reimagination">{t("Åpne Studio", "Open Studio")}</Action>
        </div>
      </Section>
      <section className="home-start" aria-labelledby="home-goal">
        <div className="mk-start">
          <h2 id="home-goal">
            {t("Hva vil du forvandle?", "What do you want to transform?")}
          </h2>
          <div className="mk-quick">
            {directions.map((direction) => (
              <Link key={direction.tool} href={"/app/tools/" + direction.tool}>
                <b aria-hidden="true">{direction.symbol}</b>
                {en ? direction.en : direction.no}
              </Link>
            ))}
          </div>
        </div>
      </section>
      <MarketingStudies group="questions" locale={locale} />
      <FaqLink locale={locale} />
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
