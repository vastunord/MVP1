import Image from "next/image";
import { FreeStudio } from "./free-studio";
import { studioVerificationStatus } from "@/server/studio-challenge";
import { noncommercialBudgetId, retailBudgetId } from "@/server/retail-render-budget";
import { pranaSettings } from "@/server/prana";
import { HeroLight } from "./hero-light";
import type { Locale } from "@/lib/i18n";
import "./home-photo-hero.css";

export function HomePhotoHero({locale, signedIn}: {locale:Locale; signedIn?:boolean}) {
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
      <HeroLight/>
      <div className="hero-entry">
        <div className="photo-hero-copy">
          <h1 id="home-title">{en ? "See your future space" : "Se ditt fremtidige rom"}<br/>{en ? "before it exists." : "før det finnes."}</h1>
          <p>{en ? "Add a room photo or floor plan. Describe what you’d like to change." : "Legg til et rombilde eller en plantegning. Beskriv hva du vil endre."}</p>
        </div>
        <FreeStudio home locale={locale} member={signedIn} renderEnabled={Boolean(signedIn && (noncommercialBudgetId(process.env) || retailBudgetId(process.env)))} improveEnabled={Boolean(pranaSettings(process.env))}
          intakeEnabled={process.env.VN_STUDIO_PRIVATE_INTAKE === "true"}
          sitekey={Object.values(studioVerificationStatus(process.env)).every(Boolean) ? process.env.STUDIO_TURNSTILE_SITE_KEY : undefined}/>
      </div>
    </div>
  </section>;
}
