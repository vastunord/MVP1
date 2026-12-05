import Image from "next/image";
import { publicHref, type Locale } from "@/lib/i18n";
import { homeComparisons } from "@/lib/home-comparisons";
import { Action } from "./marketing-elements";
import "./staging-offer.css";

export function StagingOffer({locale,compact=false}:{locale:Locale;compact?:boolean}) {
  const en=locale==="en",lang=en?1:0;
  const text=(nb:string,enText:string)=>en?enText:nb;
  const sample=homeComparisons.find(item=>item.id==="compact-living")!;
  const Heading=compact?"h2":"h1";
  return <section className="vn-staging-offer">
    <Heading>{text("Virtuell boligstyling","Virtual staging")}</Heading>
    <p>{text("Se hvordan en ny møblering og materialpalett kan endre et rom. Lag fem private konsepter gratis etter e-postbekreftelse.","See how new furniture and finishes can change a room. Create five private concepts free after verifying your email.")}</p>
    <div className="vn-staging-pair">
      {[[sample.before,sample.beforeAlt[lang],text("Før · illustrasjon","Before · illustration")],[sample.after,sample.afterAlt[lang],text("Etter · designkonsept","After · design concept")]].map(([src,alt,label],index)=>
        <figure key={src}><Image src={src} alt={alt} width={836} height={471} sizes="(max-width: 640px) 100vw, 48vw" loading={!compact && index===0 ? "eager" : "lazy"} fetchPriority={!compact && index===0 ? "high" : undefined}/><figcaption>{label}</figcaption></figure>)}
    </div>
    <p>{text("Dette er et illustrert eksempel fra VastuNord. Det viser en mulig endring. Kontroller mål, faste bygningsdeler og regler for merking før du bruker et KI-bilde i en boligannonse.","This VastuNord illustration shows one possible change. Check dimensions, fixed features and local disclosure requirements before using an AI concept in a property listing.")}</p>
    <div className="vn-staging-actions">
      <Action href={publicHref("/",locale)+"#home-composer"}>{text("Prøv med ditt eget rom","Try your own room")}</Action>
      <Action href={publicHref("/contact",locale)+"?topic=sales"} secondary>{text("Snakk om et prosjekt","Discuss your project")}</Action>
      {!compact && <Action href={publicHref("/contact",locale)+"?topic=partnership"} secondary>{text("Spør om samarbeid","Ask about a partnership")}</Action>}
    </div>
    {!compact && <dl>
      <dt>{text("Hva får jeg?","What will I receive?")}</dt><dd>{text("En privat, vannmerket designkatalog du kan bla i og laste ned.","A private, watermarked design catalogue you can browse and download.")}</dd>
      <dt>{text("Hva kan jeg laste opp?","What can I upload?")}</dt><dd>{text("Opptil tre bilder du har rett til å bruke. Fjern personopplysninger før opplasting.","Up to three photos you have permission to use. Remove personal details before uploading.")}</dd>
      <dt>{text("Er bygging inkludert?","Does this include construction?")}</dt><dd>{text("Ta kontakt for å diskutere byggeprosjektet, omfanget og et eventuelt tilbud.","Contact us to discuss the build, scope and a possible quote.")}</dd>
    </dl>}
    {!compact && <div className="vn-staging-audiences">
      <article><h2>{text("Meglere og boligselgere","Agents and home sellers")}</h2><p>{text("Vurder møblering før fotografering og visning. Ta med et foto du har lov til å bruke.","Explore furnishing choices before photography or a viewing. Start with a photo you have permission to use.")}</p>
        <Action href={publicHref("/contact",locale)+"?topic=sales"} secondary>{text("Spør om boligstyling","Ask about staging")}</Action></article>
      <article><h2>{text("Utbyggere og designere","Developers and designers")}</h2><p>{text("Vis ulike retninger for ett rom. Bruk prosjektkrav når planløsning og faste detaljer må beholdes.","Show different directions for a room. Add project requirements when the layout or fixed features should stay.")}</p>
        <Action href={publicHref("/contact",locale)+"?topic=sales"} secondary>{text("Drøft prosjektet","Discuss the project")}</Action></article>
      <article><h2>{text("Fotografer","Photographers")}</h2><p>{text("Fortell oss hvilke oppdrag, bilderettigheter og leveranser du vil samarbeide om.","Tell us about the assignments, image rights and deliverables you would like to collaborate on.")}</p>
        <Action href={publicHref("/contact",locale)+"?topic=partnership"} secondary>{text("Kontakt oss om samarbeid","Contact us about a partnership")}</Action></article>
    </div>}
  </section>;
}
