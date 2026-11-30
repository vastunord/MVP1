"use client";

import Link from "next/link";
import { useState } from "react";
import { publicHref, type Locale } from "@/lib/i18n";
import { faqCategories, faqEntries } from "@/lib/marketing-faq";
import "./marketing-content.css";

const destinations = {
  "/contact": ["Kontakt oss", "Contact us"],
  "/privacy": ["Personvern", "Privacy notice"],
  "/terms": ["Bruksvilkår", "Terms of use"],
  "/features": ["Studio og arbeidsflyter", "Studio and workflows"],
  "/login": ["Logg inn", "Sign in"],
  "/pricing": ["Priser", "Pricing"],
};
const taskLinks: Record<string, [string, string, string]> = {
  studio: ["/app/", "Åpne Studio", "Open Studio"],
  upload: ["/app/tools/room-reimagination#source-image", "Velg et bilde", "Choose a photo"],
  reopen: ["/app/projects", "Åpne prosjektene dine", "Open your projects"],
  pending: ["/app/credits", "Se forbruk", "View usage"],
  support: ["/contact", "Kontakt brukerstøtte", "Contact support"],
};
export function MarketingFaq({locale, checkoutReady = false, embedded = false}: {locale: Locale; checkoutReady?: boolean; embedded?: boolean}) {
  const [query, setQuery] = useState("");
  const en = locale === "en";
  const language = en ? "en" : "nb";
  const term = query.trim().toLocaleLowerCase(locale);
  const unavailable = en
    ? "Payments are currently unavailable. You can browse Studio without entering a payment method."
    : "Betaling er for øyeblikket utilgjengelig. Du kan bla i Studio uten å oppgi betalingsinformasjon.";
  const rows = faqEntries.filter(row => row.publishable).map(row => ({
    ...row,
    question: row[language].question,
    answer: !checkoutReady && (row.id === "price" || row.id === "recurring") ? unavailable : row[language].answer,
  })).filter(row => [row.question, row.answer, faqCategories[row.category][en ? 1 : 0]]
    .join(" ").toLocaleLowerCase(locale).includes(term));
  return <article className="v8-faq">
    {embedded ? <h2>{en ? "Frequently asked questions" : "Vanlige spørsmål"}</h2> : <h1>{en ? "Frequently asked questions" : "Vanlige spørsmål"}</h1>}
    <label>{en ? "Search questions and answers" : "Søk i spørsmål og svar"}
      <input type="search" value={query} onChange={event => setQuery(event.target.value)}/>
    </label>
    <p role="status">{rows.length} {en ? (rows.length === 1 ? "question" : "questions") : "spørsmål"}</p>
    {Object.entries(faqCategories).map(([category, names]) => {
      const questions = rows.filter(row => row.category === category);
      return questions.length > 0 && <section key={category} aria-labelledby={`faq-${category}`}>
        <h2 id={`faq-${category}`}>{names[en ? 1 : 0]}</h2>
        {questions.map(row => <details id={row.id} key={row.id}>
          <summary>{row.question}</summary>
          <p>{row.answer}</p>
          <p>{taskLinks[row.id] ? <a href={taskLinks[row.id][0]}>{taskLinks[row.id][en ? 2 : 1]}</a> : <Link href={publicHref(row.policyPath, locale)}>{destinations[row.policyPath][en ? 1 : 0]}</Link>}</p>
        </details>)}
      </section>;
    })}
    {!rows.length && <button className="button" onClick={() => setQuery("")}>{en ? "Show all questions" : "Vis alle spørsmål"}</button>}
  </article>;
}
