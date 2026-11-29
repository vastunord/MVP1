import { TransformationReveal } from "./transformation-reveal";
import { signaturePair } from "@/lib/signature-pair";
import { Action } from "./marketing-elements";
import type { Locale } from "@/lib/i18n";
import "./home-photo-hero.css";

export function HomePhotoHero({locale, uploadsEnabled}: {locale:Locale; uploadsEnabled:boolean}) {
  const en=locale==="en";
  return <section className="photo-hero" aria-labelledby="home-title">
    <div className="photo-hero-copy">
      <p className="mk-label">{en ? "Visual design & transformation" : "Visuell design og forvandling"}</p>
      <h1 id="home-title">{en ? "See what’s possible." : "Se hva som er mulig."}</h1>
      <p className="photo-hero-deck">{en ? "Explore materials, light and furniture in a space you know. Start with a photograph of your room." : "Utforsk materialer, lys og møbler i et rom du kjenner. Start med et bilde av rommet ditt."}</p>
      <div className="photo-hero-actions"><Action href="/app/">{en ? "Open Studio" : "Åpne Studio"}</Action>
        <Action secondary href={uploadsEnabled ? "/app/tools/room-reimagination#source-image" : en ? "/en/gallery" : "/gallery"}>{uploadsEnabled ? en ? "Upload your photo" : "Last opp ditt bilde" : en ? "View gallery" : "Se bildegalleriet"}</Action>
      </div>
    </div>
    <div className="photo-hero-visual"><TransformationReveal pair={signaturePair(en)} locale={locale} priority/></div>
  </section>;
}
