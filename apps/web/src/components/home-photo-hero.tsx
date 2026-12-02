import Image from "next/image";
import { FreeStudio } from "./free-studio";
import { studioVerificationStatus } from "@/server/studio-challenge";
import { pranaSettings } from "@/server/prana";
import { HeroLight } from "./hero-light";
import type { Locale } from "@/lib/i18n";
import "./home-photo-hero.css";

export function HomePhotoHero({locale}: {locale:Locale}) {
  const en = locale === "en";
  return <section className="photo-hero" aria-labelledby="home-title">
    <link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href="/fonts/zalando/expanded-latin.woff2"/>
    <link rel="preload" as="image" media="(max-width: 650px)" href="/media/signature/living-room-900.webp" fetchPriority="high"/>
    <link rel="preload" as="image" media="(min-width: 651px)" href="/media/signature/living-room-2048.webp" fetchPriority="high"/>
    <div className="hero-aperture">
      <picture className="hero-room">
        <source media="(max-width: 650px)" srcSet="/media/signature/living-room-900.webp"/>
        <Image unoptimized fetchPriority="high" loading="eager" src="/media/signature/living-room-2048.webp" width={2048} height={1157} alt=""/>
      </picture>
      <HeroLight en={en}/>
      <div className="hero-entry">
        <div className="photo-hero-copy">
          <h1 id="home-title">{en ? "Where possibilities" : "Der muligheter"}<br/>{en ? "take shape." : "tar form."}</h1>
          <p>{en ? "Upload a room photo or floor plan, or describe the space you have in mind." : "Legg til et rombilde eller en plantegning, eller beskriv rommet du ser for deg."}</p>
        </div>
        <FreeStudio home locale={locale} improveEnabled={Boolean(pranaSettings(process.env))}
          intakeEnabled={process.env.VN_STUDIO_PRIVATE_INTAKE === "true"}
          sitekey={Object.values(studioVerificationStatus(process.env)).every(Boolean) ? process.env.STUDIO_TURNSTILE_SITE_KEY : undefined}/>
      </div>
    </div>
  </section>;
}
