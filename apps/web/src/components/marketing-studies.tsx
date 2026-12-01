import Image from "next/image";
import Link from "next/link";
import { publicHref, type Locale } from "@/lib/i18n";
import { marketingCards } from "@/lib/marketing-cards";
import { Section, Action } from "./marketing-elements";
import "./marketing-content.css";

const groups = {
  explore: ["Seks måter å utforske stuen på", "Six ways to explore your living room"],
  steps: ["Fra idé til valg", "From idea to decision"],
  audiences: ["Hvem er det for?", "Who is it for?"],
  questions: ["Designvalg skal ikke føles som et sprang i blinde.", "Design shouldn’t feel like a leap of faith."],
} as const;

export function MarketingStudies({ group, locale }: { group: keyof typeof groups; locale: Locale }) {
  const en = locale === "en";
  const List = group === "steps" ? "ol" : "ul";
  return <Section id={group} tone={group === "audiences" || group === "questions" ? "sand" : undefined}>
    <div className="story-heading"><h2>{groups[group][en ? 1 : 0]}</h2><Action href="/app/">{en ? "Try Studio for free" : "Prøv Studio gratis"}</Action></div>
    <p className="v8-art-note">{en ? "Illustrated with AI concepts." : "Illustrert med AI-konsepter."}</p>
    <List className={`v8-story-cards v8-${group}`}>
      {marketingCards.filter(card => card.group === group).map(card => {
        const copy = en ? card.en : card.nb;
        return <li key={card.key}>
          <Image unoptimized src={`/media/editorial-v8/${card.key}.webp`} width={card.width} height={card.height} alt={copy.alt}/>
          <div><h3>{"tool" in card ? <Link href={`/app/tools/${card.tool}`}>{copy.title}</Link> : copy.title}</h3><p>{copy.body}</p>

          </div>
        </li>;
      })}
    </List>
  </Section>;
}

export function FaqLink({locale}: {locale: Locale}) {
  return <div className="mk-wrap v8-faq-link"><Link href={publicHref("/faq",locale)}>{locale === "en" ? "Frequently asked questions" : "Vanlige spørsmål"} <span aria-hidden="true">→</span></Link></div>;
}
