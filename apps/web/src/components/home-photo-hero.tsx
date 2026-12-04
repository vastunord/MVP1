import Image from "next/image";
import type { ReactNode } from "react";
import { FreeStudio } from "./free-studio";
import { studioVerificationStatus } from "@/server/studio-challenge";
import { guestActivation } from "@/server/studio-activation";
import { pranaSettings } from "@/server/prana";
import { homepageOnly } from "@/lib/homepage-surface";
import { HeroLight } from "./hero-light";
import type { Locale } from "@/lib/i18n";
import "./home-photo-hero.css";

export function HomePhotoHero({locale, signedIn, footer}: {locale:Locale; signedIn?:boolean; footer:ReactNode}) {
  const en = locale === "en";
  const activation = guestActivation();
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
          <h1 id="home-title">{en ? "See your future space" : "Se ditt fremtidige rom"}{" "}<br/>{en ? "before it exists." : "før det finnes."}</h1>
          <p>{en ? "Describe the home you want to create. Add up to three reference images, then talk with us about building it." : "Beskriv hjemmet du vil skape. Legg til inntil tre referansebilder, og snakk med oss om å bygge det."}</p>
        </div>
        <FreeStudio home renderOnly={homepageOnly()} locale={locale} member={signedIn} guestRendering={Boolean(activation)} controlled={activation?.mode === "controlled"} improveEnabled={Boolean(pranaSettings(process.env))}
          intakeEnabled={process.env.VN_STUDIO_PRIVATE_INTAKE === "true"}
          sitekey={Object.values(studioVerificationStatus(process.env)).every(Boolean) ? process.env.STUDIO_TURNSTILE_SITE_KEY : undefined}/>
      </div>
      {footer}
    </div>
  </section>;
}
