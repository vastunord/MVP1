import Image from "next/image";
import { publicHref, type Locale } from "@/lib/i18n";
import { homeComparisons, localizeComparison } from "@/lib/home-comparisons";
import { Action } from "./marketing-elements";
import { aboutStory } from "./about-story-copy";
import { foundersLetter } from "./about-story-letter";
import "./about-story.css";

function Paragraphs({ lines }: { lines: readonly string[] }) {
  return <>{lines.map(line => <p key={line}>{line}</p>)}</>;
}

export function AboutStory({ locale }: { locale: Locale }) {
  const language = locale === "en" ? "en" : "nb";
  const c = aboutStory[language];
  const pair = localizeComparison(homeComparisons[0], language === "en");
  const actions = <div className="about-actions">
    <Action href="/app/">{c.studio}</Action>
    <Action href={publicHref("/gallery", locale)} secondary>{c.gallery}</Action>
  </div>;
  function heading(index: number, id: string) {
    return <header className="about-heading">
      {c.labels[index] !== c.titles[index].replace(/\.$/, "") && <p className="about-label">{c.labels[index]}</p>}
      <h2 id={id}>{c.titles[index]}</h2>
    </header>;
  }
  return <article className="about-story">
    <section className="about-hero" aria-labelledby="about-title">
      <div className="about-hero-photo">
        <Image unoptimized src="/reference/editorial/about-hero.webp" alt={c.images[0]} width={1100} height={733} preload />
      </div>
      <div className="about-hero-copy">
        <p className="about-label">{c.labels[0]}</p>
        <h1 id="about-title">{c.titles[0]}</h1>
        <p className="about-lead">{c.lead}</p>
        <p>{c.intro} {c.purpose}</p>
        {actions}
      </div>
    </section>

    <section id="audiences" className="about-chapter about-people" aria-labelledby="about-people">
      {heading(1, "about-people")}
      <div className="about-prose"><Paragraphs lines={c.people}/><p><strong>{c.motto}</strong></p></div>
    </section>

    <section className="about-story-study" aria-labelledby="about-beginning">
      <figure><Image unoptimized src="/reference/editorial/about-study.webp" width={1100} height={733} alt={c.images[1]} /></figure>
      <div className="about-study-copy">
        {heading(2, "about-beginning")}
        <p className="about-question">{c.question}</p>
        <Paragraphs lines={c.story}/>
      </div>
    </section>

    <section className="about-aim about-mission" aria-labelledby="about-mission">
      {heading(3, "about-mission")}<Paragraphs lines={c.mission}/>
    </section>
    <section className="about-aim about-vision" aria-labelledby="about-vision">
      {heading(4, "about-vision")}<Paragraphs lines={c.vision}/>
    </section>

    <section className="about-wide about-beyond" aria-labelledby="about-beyond">
      {heading(5, "about-beyond")}<p className="about-intro">{c.comparisonIntro}</p>
      <div className="about-compare-title" aria-hidden="true">{c.columns.map(col => <span key={col}>{col}</span>)}</div>
      <ul className="about-compare">
        {c.rows.map(([imageTitle, imageBody, approachTitle, approachBody]) =>
          <li key={imageTitle}><div><span className="about-column-caption">{c.columns[0]}</span><strong>{imageTitle}</strong><p>{imageBody}</p></div>
            <div><span className="about-column-caption">{c.columns[1]}</span><strong>{approachTitle}</strong><p>{approachBody}</p></div></li>)}
      </ul>
      <dl className="about-availability">
        <div><dt>{c.now}</dt><dd>{c.today}</dd></div>
        <div><dt>{c.later}</dt><dd>{c.future}</dd></div>
      </dl>
    </section>

    <section className="about-chapter about-letter" aria-labelledby="about-founders">
      {heading(6, "about-founders")}
      <div className="about-letter-body">
        <Paragraphs lines={foundersLetter[language]} />
        <p className="about-last-word">{c.lastWord}</p><p className="about-signature">— {c.signature}</p>
      </div>
    </section>

    <section className="about-wide about-approach" aria-labelledby="about-approach">
      {heading(7, "about-approach")}
      <figure className="about-room-pair" aria-label={c.example}>
        {[[pair.before, pair.beforeAlt, c.before], [pair.after, pair.afterAlt, c.after]].map(([src, alt, caption]) =>
          <figure key={src}><Image unoptimized src={src} alt={alt} width={1668} height={943} /><figcaption>{caption}</figcaption></figure>)}
      </figure>
      <ol className="about-steps">
        {c.steps.map(([name, title, body]) => <li key={name}><span className="about-label">{name}</span><h3>{title}</h3><p>{body}</p></li>)}
      </ol>
    </section>

    <section className="about-chapter about-values" aria-labelledby="about-values">
      {heading(8, "about-values")}<dl>
        {c.values.map(([value, body]) => <div key={value}><dt>{value}</dt><dd>{body}</dd></div>)}
      </dl>
    </section>

    <section className="about-chapter about-commitment" aria-labelledby="about-commitment">
      {heading(9, "about-commitment")}<div className="about-prose"><Paragraphs lines={c.commitment}/></div>
    </section>

    <section className="about-closing" aria-labelledby="about-next">
      <Image unoptimized src="/reference/editorial/about-close.webp" width={1100} height={733} alt={c.images[2]}/>
      <div>{heading(10, "about-next")}<p>{c.closing}</p><p className="about-tagline">{c.tagline}</p>{actions}</div>
    </section>
  </article>;
}
