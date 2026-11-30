"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { publicHref, type Locale } from "@/lib/i18n";
import { marketingResources } from "@/lib/marketing-resources";
import { workflowThumbnail } from "@/lib/workflow-thumbnail";
import { knowledgeSearch, readKnowledgeState, type KnowledgeState } from "@/lib/knowledge-state";
import type { StudyCard } from "@/lib/visual-studies";
import { StudyPagination, studyPageSize } from "./study-pagination";
import { TopicChoices } from "./topic-choices";
import { KnowledgeReturn } from "./knowledge-return";
import { Action, Closing, Photo, Section } from "./marketing-elements";
import { MarketingStudies, FaqLink } from "./marketing-studies";
import { SupportForm } from "./support-form";
import { supportTopics } from "@/lib/support";
import "./marketing-pages.css";

type T = (nb: string, en: string) => string;
type PageContext = { locale: Locale; t: T; newsletter?: boolean; contactTopic?: string | string[] };
function Hero({
  caption,
  title,
  body,
  photo,
  split = false,
  children,
}: {
  caption: string;
  title: string;
  body: string;
  photo: string;
  split?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className={`mp-hero ${split ? "mp-split" : ""}`}>
      {!split && (
        <div className="mp-backdrop">
          <Photo name={photo} />
        </div>
      )}
      <div className="mp-hero-inner">
        <div className="mp-copy">
          <p className="mp-kicker">{caption}</p>
          <h1>{title}</h1>
          <p>{body}</p>
          {children}
        </div>
        {split && (
          <div className="mp-hero-photo">
            <Photo name={photo} />
          </div>
        )}
      </div>
    </section>
  );
}
function Cards({
  items,
}: {
  items: { title: string; body: string; href?: string }[];
}) {
  return (
    <div className="mp-cards">
      {items.map(({ title, body, href }) => (
        <article key={title}>
          <h3>{href ? <Link href={href}>{title} <span aria-hidden="true">↗</span></Link> : title}</h3>
          <p>{body}</p>
        </article>
      ))}
    </div>
  );
}
function About({ locale, t }: PageContext) {
  return (
    <>
      <Hero
        split
        caption={t("Om Vastu Nord", "About Vastu Nord")}
        title={t(
          "Du skal slippe å se alt for deg i hodet.",
          "You shouldn’t have to imagine it all in your head.",
        )}
        body={t(
          "Det er lettere å snakke om en forandring når du kan se den. Vi utforsker rom, lys og materialer med utgangspunkt i hjemmet ditt.",
          "A change is easier to discuss when you can see it. We explore space, light and materials with your home as the starting point.",
        )}
        photo="editorial/about-hero"
      >
        <div className="mp-link-row">
          <Action href="/app/">
            {t("Åpne Studio", "Open Studio")}
          </Action>
          <Action href="#audiences" secondary>
            {t("Se eksempler", "See examples")}
          </Action>
        </div>
      </Hero>
      <Section tone="dark">
        <div className="mp-feature-row">
          <Photo name="editorial/about-study" />
          <div>
            <p className="mp-kicker">{t("Vår idé", "Our mission")}</p>
            <h2>
              {t(
                "Når du ser en mulighet, endrer det valget.",
                "Seeing a possibility changes the decision.",
              )}
            </h2>
            <p>
              {t(
                "Et bilde gir deg noe konkret å sammenligne, justere og snakke om før du går videre.",
                "An image gives you something specific to compare, refine and discuss before moving forward.",
              )}
            </p>
            <p>{t("Shenoy Gruppen driver Vastu Nord fra Asker.", "Shenoy Gruppen operates Vastu Nord from Asker, Norway.")} <Link href={publicHref("/contact", locale)}>{t("Kontakt oss", "Contact us")}</Link>.</p>
          </div>
        </div>
      </Section>
      <MarketingStudies group="audiences" locale={locale} />
      <Closing
        photo="about-close"
        locale={locale}
        title={t(
          "Utforsk mulighetene for ditt rom.",
          "Explore what your space could become.",
        )}
      />
    </>
  );
}
function Features({ locale, t }: PageContext) {
  return (
    <>
      <Hero
        split
        caption={t("Interiør og uterom", "Interiors and outdoor spaces")}
        title={t(
          "Utforsk en ny retning for rommet, fasaden eller hagen.",
          "Explore a new direction for a room, façade or garden.",
        )}
        body={t(
          "Utforsk hvordan møbler, materialer og dagslys kan forandre rommet, før du bestemmer deg.",
          "Explore the difference furniture, finishes and daylight can make before you decide.",
        )}
        photo="editorial/feature-hero"
      >
        <div className="mp-link-row">
          <Action href="/app/">
            {t("Åpne Studio", "Open Studio")}
          </Action>
          <Action href="#explore" secondary>
            {t("Se eksempler", "See examples")}
          </Action>
        </div>
      </Hero>
      <Section>
        <div className="mp-feature-row">
          <div>
            <h2>
              {t(
                "Å pusse opp innebærer mange valg.",
                "Renovating means making decisions.",
              )}
            </h2>
            <p>
              {t(
                "En liten materialprøve kan være vanskelig å vurdere i et helt rom. Et visuelt utgangspunkt gjør det enklere å sammenligne alternativene.",
                "A single material swatch can be hard to picture across a whole room. A visual starting point makes alternatives easier to compare.",
              )}
            </p>
          </div>
          <Photo name="editorial/feature-materials" />
        </div>
      </Section>
      <MarketingStudies group="explore" locale={locale} />
      <Section>
        <h2>{t("Utenfor inngangsdøren", "Beyond the front door")}</h2>
        <div className="mp-cards feature-workflows">
          {[
            ["outdoor-visualization", t("Hus og fasade", "House and façade"), t("Utforsk hvordan kledning, farge og lys virker sammen.", "Explore how cladding, colour and daylight work together.")],
            ["hardscape-design", t("Stier og terrasser", "Paths and terraces"), t("Sammenlign belegning og hvordan du beveger deg mellom sonene.", "Compare paving and the routes between outdoor spaces.")],
            ["garden-design", t("Hage og beplantning", "Garden and planting"), t("Utforsk høyder, siktlinjer og grønne rom.", "Explore planting heights, sight lines and sheltered corners.")],
          ].map(([tool, title, detail]) => <article key={tool}>
            <Image src={workflowThumbnail(tool)} alt="" width={360} height={230} unoptimized />
            <h3>{title}</h3><p>{detail}</p>
            <Action href={"/app/tools/" + tool}>{t("Åpne Studio", "Open Studio")}</Action>
          </article>)}
        </div>
      </Section>
      <Section tone="sand">
        <div className="mp-feature-row">
          <Photo name="editorial/feature-application" />
          <div>
            <h2>
              {t(
                "Ta med ideen inn i rommet.",
                "Bring the idea into your room.",
              )}
            </h2>
            <p>
              {t(
                "Se fargene sammen, sammenlign materialene og finn ordene for det du vil endre.",
                "See colours together, compare finishes and find the words for what you want to change.",
              )}
            </p>
          </div>
        </div>
      </Section>
      <MarketingStudies group="steps" locale={locale} />
      <FaqLink locale={locale} />
      <Closing
        photo="feature-close"
        locale={locale}
        title={t(
          "Se på stuen med nye øyne.",
          "See your living room in a new light.",
        )}
      />
    </>
  );
}
function Resources({ locale, t, studyCards }: PageContext & { studyCards: StudyCard[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(-1);
  const [kind, setKind] = useState<KnowledgeState["kind"]>();
  const [page, setPage] = useState(0);
  const { categories, articles } = marketingResources(locale);
  useEffect(() => {
    const restore = () => {
      const state = readKnowledgeState(window.location.search);
      setQuery(state.query); setFilter(state.topic); setPage(state.page); setKind(state.kind);
    };
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function update(changes: KnowledgeState) {
    const state = {kind, ...changes};
    setKind(state.kind);
    setQuery(state.query); setFilter(state.topic); setPage(state.page);
    window.history.replaceState(window.history.state, "", window.location.pathname + knowledgeSearch(state) + window.location.hash);
  }
  const results = [...articles, ...studyCards].filter(
    (a) =>
      (filter < 0 || a.tags.includes(filter)) &&
      (!kind || (kind === "guide") === ("body" in a)) &&
      [a.name, a.intro, ...a.tags.map((i) => categories[i])]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
  );
  const visiblePage = Math.min(page, Math.max(0, Math.ceil(results.length / studyPageSize) - 1));
  return (
    <>
      <Hero
        caption={t("Ressurser", "Resource center")}
        title={t(
          "Lær. Utforsk. Bli inspirert.",
          "Learn. Explore. Get inspired.",
        )}
        body={t(
          "Finn en idé, utforsk en stil eller lær å bruke Studio.",
          "Find inspiration, explore a style or learn your way around Studio.",
        )}
        photo="editorial/resources-hero"
      >
        <label className="mp-search">
          {t("Søk i ressurser", "Search resources")}
          <input
            type="search"
            value={query}
            onChange={(e) => update({query: e.target.value, topic: filter, page: 0})}
            placeholder={t(
              "Søk etter guider og temaer",
              "Search guides and topics",
            )}
          />
        </label>
      </Hero>
      <Section id="articles">
        <div className="resource-kinds" role="group" aria-label={t("Ressurstype", "Resource type")}>
          {([undefined, "guide", "study"] as const).map(type => <button key={type ?? "all"} type="button" aria-pressed={kind === type}
            onClick={() => update({kind: type, topic:filter, page:0, query})}>
            {type === "guide" ? t("Praktiske guider", "Practical guides") : type === "study" ? t("Bildestudier", "Visual studies") : t("Alle ressurser", "All resources")}
          </button>)}
        </div>
        <div className="mp-section-line">
          <h2>{t("Guider og bildestudier", "Guides and visual studies")} ({results.length})</h2>
          <TopicChoices
            label={t("Filtrer på tema", "Filter by topic")}
            options={[{ id: -1, name: t("Alle temaer", "All topics") }, ...categories.map((name, id) => ({ id, name }))]}
            value={filter}
            onChange={(id) => update({query, topic: id, page: 0})}
          />
        </div>
        <div className="mp-reads">
          {results.slice(visiblePage * studyPageSize, (visiblePage + 1) * studyPageSize).map((a) => (
            <article key={a.id} className="mp-read">
              <Link href={publicHref("/resources/" + a.id, locale) + knowledgeSearch({query, topic: filter, page: visiblePage, kind})}>
                <span className="mp-read-image">
                  <Photo name={a.image} />
                </span>
                <span className="mp-read-copy">
                  <small>{"body" in a ? t("Guide", "Guide") : t("Bildestudie", "Visual study")} · {categories[a.tags[0]]}</small>
                  <strong>{a.name}</strong>
                  <span>{a.intro}</span>
                  <u>{"body" in a ? t("Les guiden", "Read guide") : t("Se bildestudien", "View visual study")}</u>
                </span>
              </Link>
            </article>
          ))}
        </div>
        <StudyPagination page={visiblePage} count={results.length} locale={locale} move={(next) => update({query, topic: filter, page: next})}/>
        {!results.length && (
          <div role="status">
            <p>
              {t(
                "Ingen guider eller bildestudier passer til søket.",
                "No guides or visual studies match your search.",
              )}
            </p>
            <button
              className="button"
              onClick={() => {
                update({topic: -1, query: "", page: 0, kind: undefined});
              }}
            >
              {t("Vis alle ressurser", "Show all resources")}
            </button>
          </div>
        )}
      </Section>
      <Section tone="sand">
        <h2>{t("Utforsk etter tema", "Explore by topic")}</h2>
        <div className="mp-topics">
          {categories.map((c, i) => (
            <a
              key={c}
              href="#articles"
              onClick={() => {
                update({topic: i, query: "", page: 0});
              }}
            >
              {c} <span aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </Section>
      <Closing
        photo="resources-close"
        locale={locale}
        title={t("Gå fra idé til romstudie.", "Take an idea into Studio.")}
      />
    </>
  );
}
function Contact({ locale, t, newsletter = false, contactTopic }: PageContext) {
  const paths = [
    [
      t("Produkthjelp", "Product support"),
      t(
        "Finn hjelp med arbeidsflytene i Studio.",
        "Find help with Studio workflows.",
      ),
    ],
    [
      t("Salg", "Sales"),
      t(
        "Spør om visualisering som del av et bygge- eller oppussingsprosjekt.",
        "Ask about visualization for a building or renovation project.",
      ),
    ],
    [
      t("Samarbeid", "Partnerships"),
      t("Utforsk muligheter for samarbeid.", "Explore partnership enquiries."),
    ],
    [
      t("Tilbakemelding", "Feedback"),
      t(
        "Del en idé om produktopplevelsen.",
        "Share an idea about the product experience.",
      ),
    ],
    [t("Vannmerke", "Watermark"), t("Be om vurdering av en eksport uten vannmerke.", "Request a review for a watermark-free export.")],
  ];
  const [subject, setSubject] = useState(Math.max(0, supportTopics.findIndex(value => value === contactTopic)));
  return (
    <>
      <Hero
        caption={t("Kontakt", "Contact")}
        title={t(
          "La oss snakke om rommet ditt.",
          "Let’s talk about your space.",
        )}
        body={t(
          "Velg et tema eller finn svar på vanlige spørsmål om Studio.",
          "Choose a topic or find answers to common questions about Studio.",
        )}
        photo="editorial/contact-hero"
      >
        <Action href="#contact-paths">
          {t("Se kontaktmuligheter", "Explore contact options")}
        </Action>
      </Hero>
      <Section id="contact-paths">
        <h2>{t("Velg riktig inngang.", "Pick the right door.")}</h2>
        <div className="mp-topics mp-contact-paths">
          {paths.map(([name, hint], i) => (
            <a href="#contact-form" aria-current={subject === i ? "true" : undefined} onClick={() => setSubject(i)} key={name}>
              <strong>{name} ↘</strong>
              <p>{hint}</p>
            </a>
          ))}
        </div>
      </Section>
      <Section tone="sand" id="contact-form">
        <div className="mp-form-grid">
          <div>
            <p className="mp-kicker">{paths[subject][0]}</p>
            <h2>{t("Send en melding", "Send a message")}</h2>
            <p>
              {t(
                "Fortell hva du trenger hjelp til. Unngå sensitive personopplysninger.",
                "Tell us what you need help with. Leave out sensitive personal information.",
              )}
            </p>
            <Action href="/app/" secondary>
              {t("Åpne Studio", "Open Studio")}
            </Action>
          </div>
          <SupportForm locale={locale} topic={supportTopics[subject]} newsletter={newsletter}/>
        </div>
      </Section>
      <FaqLink locale={locale} />
      <Closing
        photo="contact-close"
        locale={locale}
        title={t("Bli kjent med Studio.", "Get to know Studio.")}
      />
    </>
  );
}
export function MarketingPages({
  locale,
  page,
  newsletter = false,
  contactTopic,
  studyCards = [],
}: {
  locale: Locale;
  page: string;
  authReady?: boolean;
  newsletter?: boolean;
  contactTopic?: string | string[];
  studyCards?: StudyCard[];
}) {
  const t: T = (nb, en) => (locale === "en" ? en : nb);
  if (page.startsWith("resources/")) {
    const { articles, categories } = marketingResources(locale);
    const article = articles.find(
      (a) => a.id === page.slice("resources/".length),
    );
    if (!article) return null;
    const relevance = (other: typeof article) => Number(other.tool === article.tool) * 3 + other.tags.filter(tag => article.tags.includes(tag)).length;
    const related = articles.filter(a => a.id !== article.id).sort((a,b) => relevance(b) - relevance(a)).slice(0, 2);
    return (
      <div className="mp-pages">
        <article>
          <Hero
            split
            caption={categories[article.tags[0]]}
            title={article.name}
            body={article.intro}
            photo={article.detailImage}
          >
            <KnowledgeReturn locale={locale} className="mk-action secondary">
              {t("Alle guider", "All guides")}
            </KnowledgeReturn>
          </Hero>
          <Section>
            <div className="mp-article-body">
              <p>{article.body}</p>
              <h2>{t("Sammenlign alternativene", "Compare the options")}</h2>
              <p>{article.compare}</p>
              <h2>{t("Dette kan ikke bildet bekrefte", "What the image cannot confirm")}</h2>
              <p>{article.limitation}</p>
              <h2>{t("Neste steg", "Next step")}</h2>
              <p>{article.nextStep}</p>
              <Action href={"/app/tools/" + article.tool}>
                {t("Åpne Studio", "Open Studio")}
              </Action>
            </div>
          </Section>
        </article>
        <Section tone="sand">
          <h2>{t("Les videre", "Related reading")}</h2>
          <Cards
            items={related.map((a) => ({
              title: a.name,
              body: a.intro,
              href: publicHref("/resources/" + a.id, locale),
            }))}
          />
        </Section>
      </div>
    );
  }
  if (page === "resources") return <div className="mp-pages"><Resources locale={locale} t={t} studyCards={studyCards}/></div>;
  const views: Record<string, (props: PageContext) => ReactNode> = {
    about: About,
    features: Features,
    contact: Contact,
  };
  const View = views[page];
  return View ? (
    <div className="mp-pages">
      <View key={typeof contactTopic === "string" ? contactTopic : page} locale={locale} t={t} newsletter={newsletter} contactTopic={contactTopic} />
    </div>
  ) : null;
}
