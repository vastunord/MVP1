import Image from "next/image";
import { Action } from "./marketing-elements";
import { HeroLight } from "./hero-light";
import { HeroWorkflow } from "./hero-workflow";
import type { Locale } from "@/lib/i18n";
import "./home-photo-hero.css";

export function HomePhotoHero({locale, uploadsEnabled}: {locale:Locale; uploadsEnabled:boolean}) {
  const en = locale === "en";
  return <section className="photo-hero" aria-labelledby="home-title">
    <div className="photo-hero-copy">
      <h1 id="home-title">{en ? "See what’s possible." : "Se hva som er mulig."}</h1>
      <p>{en ? "Turn a room photo into an AI design you can compare with the original." : "Gjør et romfoto om til et KI-forslag du kan sammenligne med originalen."}</p>
    </div>
    <div className="hero-aperture">
      <picture className="hero-room">
        <source media="(max-width: 650px)" srcSet="/media/signature/living-room-900.webp"/>
        <Image unoptimized fetchPriority="high" loading="eager" src="/media/signature/living-room-2048.webp" width={2048} height={1157} alt=""/>
      </picture>
      <HeroLight en={en}/>
      <div className="hero-foot">
        <div className="hero-note">
          <p>{en ? "Explore materials, light and furniture in a space you know. Start with a photograph of your room." : "Utforsk materialer, lys og møbler i et rom du kjenner. Start med et bilde av rommet ditt."}</p>
          <div className="photo-hero-actions"><Action href="/app/">{en ? "Click here to access the studio. Try it free." : "Klikk her for å åpne Studio. Prøv det gratis."}</Action></div>
          <a href={uploadsEnabled ? "/app/tools/room-reimagination#source-image" : en ? "/en/gallery" : "/gallery"}>{uploadsEnabled ? en ? "Upload your photo" : "Last opp ditt bilde" : en ? "View gallery" : "Se bildegalleriet"} <span aria-hidden="true">↗</span></a>
        </div>
        <HeroWorkflow locale={locale}/>
      </div>
    </div>
  </section>;
}
