import Image from "next/image";
import { FreeStudio } from "./free-studio";
import { studioVerificationStatus } from "@/server/studio-challenge";
import { HeroLight } from "./hero-light";
import type { Locale } from "@/lib/i18n";
import "./home-photo-hero.css";

export function HomePhotoHero({locale}: {locale:Locale}) {
  const en = locale === "en";
  return <section className="photo-hero" aria-labelledby="home-title">
    <div className="hero-aperture">
      <picture className="hero-room">
        <source media="(max-width: 650px)" srcSet="/media/signature/living-room-900.webp"/>
        <Image unoptimized fetchPriority="high" loading="eager" src="/media/signature/living-room-2048.webp" width={2048} height={1157} alt=""/>
      </picture>
      <HeroLight en={en}/>
      <div className="hero-entry">
        <div className="photo-hero-copy">
          <h1 id="home-title">{en ? "See your space" : "Se rommet ditt"}<br/>{en ? "in a new light." : "i et nytt lys."}</h1>
          <p>{en ? "Start with a photo. Explore a new direction for your room." : "Begynn med et bilde. Utforsk en ny retning for rommet ditt."}</p>
        </div>
        <FreeStudio home locale={locale} improveEnabled={false}
          intakeEnabled={process.env.VN_STUDIO_PRIVATE_INTAKE === "true"}
          sitekey={Object.values(studioVerificationStatus(process.env)).every(Boolean) ? process.env.STUDIO_TURNSTILE_SITE_KEY : undefined}/>
      </div>
    </div>
  </section>;
}
