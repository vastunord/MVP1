import { approvedPlan, checkoutReady } from "@/server/billing-policy";
import type { Locale } from "@/lib/i18n";
import { Action, Closing, Photo, Section } from "./marketing-elements";
import { FaqLink } from "./marketing-studies";

export function publicOffer() {
  const plan = approvedPlan(process.env);
  if (!plan || !(["vipps", "stripe"] as const).some(provider => checkoutReady(provider, process.env, plan))) return null;
  return { title: plan.title, amount: plan.priceOre / 100, units: plan.monthlyUnits };
}

export function MarketingPricing({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const offer = publicOffer();
  return <div className="mp-pages">
    <header className="mp-hero">
      <div className="mp-backdrop"><Photo name="editorial/pricing-hero"/></div>
      <div className="mp-hero-inner"><div className="mp-copy">
        <p className="mp-kicker">{en ? "Studio access" : "Tilgang til Studio"}</p>
        <h1>{en ? "Plans and pricing" : "Tilgang og priser"}</h1>
        <p>{en ? "Browse the public collection and choose how you want to work with your own space." : "Utforsk den åpne samlingen og velg hvordan du vil arbeide med ditt eget rom."}</p>
        <Action href="#plans">{en ? "View options" : "Se mulighetene"}</Action>
      </div></div>
    </header>
    <Section id="plans">
      <h2>{en ? "Your options" : "Dine muligheter"}</h2>
      <div className="mp-plans">
        <article><h3>Studio</h3><p>{en ? "You can browse all 17 workflows without a payment card." : "Du kan bla gjennom alle 17 arbeidsflytene uten betalingskort."}</p>
          <Action href="/app/">{en ? "Open Studio" : "Åpne Studio"}</Action></article>
        <article><h3>{offer?.title ?? (en ? "Paid access" : "Betalt tilgang")}</h3>
          {offer ? <><p>{new Intl.NumberFormat(locale,{style:"currency",currency:"NOK"}).format(offer.amount)} {en ? "per month" : "per måned"}</p>
            <p>{offer.units} {en ? "render units per month" : "bildeenheter per måned"}</p>
            <Action href="/app/billing">{en ? "View subscription details" : "Se abonnementsdetaljer"}</Action></>
            : <><p role="status">{en ? "Payments are currently unavailable." : "Betaling er for øyeblikket utilgjengelig."}</p>
              <a href="mailto:contact@vastu.no">{en ? "Ask about paid access" : "Spør om betalt tilgang"}</a></>}
          <p>{en ? "One purchased image unit covers one completed still render. Comparing, downloading and reopening a saved image use no additional units." : "Én kjøpt bildeenhet dekker ett ferdig stillbilde. Sammenligning, nedlasting og gjenåpning av lagrede bilder bruker ingen ekstra enheter."}</p>
        </article>
      </div>
    </Section>
    <FaqLink locale={locale}/>
    <Closing photo="pricing-close" locale={locale} title={en ? "Your next interior project" : "Ditt neste interiørprosjekt"}/>
  </div>;
}
