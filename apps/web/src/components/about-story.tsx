import Image from "next/image";
import { publicHref, type Locale } from "@/lib/i18n";
import { Action } from "./marketing-elements";
import "./about-story.css";

export function AboutStory({locale}:{locale:Locale}) {
  const en=locale==="en";
  return <article className="about-story about-compact">
    <section className="about-hero" aria-labelledby="about-title">
      <div className="about-hero-photo"><Image unoptimized src="/reference/editorial/about-hero.webp"
        alt={en?"A sunlit interior with natural finishes":"Et lyst interiør med naturlige overflater"} width={1100} height={733} preload/></div>
      <div className="about-hero-copy">
        <h1 id="about-title">{en?"Imagine it. See it. Build it.":"Se for deg. Visualiser. Bygg."}</h1>
        <p className="about-lead">{en?"We help you see what a space could become before work begins.":"Vi hjelper deg å se hva et rom kan bli før arbeidet starter."}</p>
        <p>{en?"VastuNord brings together Norwegian design sensibility, the spatial traditions of Vastu and digital visualisation. Explore materials, light and layouts, then take your preferred direction into a conversation about building it.":"VastuNord forener norsk designfølelse, Vastus romtradisjoner og digital visualisering. Utforsk materialer, lys og planløsninger, og ta med favoritten inn i en samtale om å bygge den."}</p>
        <div className="about-actions"><Action href={publicHref("/contact",locale)}>{en?"Discuss your project":"Snakk med oss"}</Action>
          <Action secondary href={publicHref("/gallery",locale)}>{en?"See the gallery":"Se galleriet"}</Action></div>
      </div>
    </section>
  </article>;
}
