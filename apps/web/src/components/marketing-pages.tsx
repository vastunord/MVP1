"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { publicHref, type Locale } from "@/lib/i18n";
import type { KnowledgeResult } from "@/lib/knowledge-results";
import { workflowThumbnail } from "@/lib/workflow-thumbnail";
import { knowledgeSearch, readKnowledgeState, type KnowledgeState } from "@/lib/knowledge-state";
import { StudyPagination } from "./study-pagination";
import { FullPhoto } from "./photo-viewer";
import { Action, Closing, Photo, Section } from "./marketing-elements";
import { MarketingStudies, FaqLink } from "./marketing-studies";
import { SupportForm } from "./support-form";
import { supportTopics } from "@/lib/support";
import { billingMerchant } from "@/lib/billing-merchant";
import "./marketing-pages.css";
import "./contact-letter.css";

type T = (nb: string, en: string) => string;
type PageContext = { locale: Locale; t: T; newsletter?: boolean; contactTopic?: string | string[] };
function Hero({
  caption,
  title,
  body,
  photo,
  split = false,
  photoLocale,
  children,
}: {
  caption: string;
  title: string;
  body: string;
  photo: string;
  split?: boolean;
  photoLocale?: Locale;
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
            {photoLocale ? <FullPhoto en={photoLocale === "en"} name={photo} title={title}/> : <Photo name={photo} />}
          </div>
        )}
      </div>
    </section>
  );
}
const AboutStoryPage = dynamic<{ locale: Locale }>(() => import("./about-story").then(module => module.AboutStory));
function About({ locale }: PageContext) {
  return <AboutStoryPage locale={locale}/>;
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

          <Action href="#explore" secondary>
            {t("Se eksempler", "See examples")}
          </Action>
        </div>
      </Hero>
      <MarketingStudies group="explore" locale={locale} />
      <Section>
        <div className="story-heading"><h2>{t("Utenfor inngangsdøren", "Beyond the front door")}</h2></div>
        <div className="mp-cards feature-workflows">
          {[
            ["outdoor-visualization", t("Hus og fasade", "House and façade"), t("Utforsk hvordan kledning, farge og lys virker sammen.", "Explore how cladding, colour and daylight work together.")],
            ["hardscape-design", t("Stier og terrasser", "Paths and terraces"), t("Sammenlign belegning og hvordan du beveger deg mellom sonene.", "Compare paving and the routes between outdoor spaces.")],
            ["garden-design", t("Hage og beplantning", "Garden and planting"), t("Utforsk høyder, siktlinjer og grønne rom.", "Explore planting heights, sight lines and sheltered corners.")],
          ].map(([tool, title, detail]) => <article key={tool}>
            <Image src={workflowThumbnail(tool)} alt="" width={360} height={230} unoptimized />
            <h3><Link href={"/app/tools/" + tool}>{title}</Link></h3><p>{detail}</p>

          </article>)}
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
function Resources({ locale, t, initial }: PageContext & { initial: KnowledgeResult }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(-1);
  const [kind, setKind] = useState<KnowledgeState["kind"]>();
  const [page, setPage] = useState(0);
  const [loaded,setLoaded]=useState({key:"",data:initial});
  const [failedKey,setFailedKey]=useState<string|null>(null);
  const key=knowledgeSearch({query,topic:filter,page,kind});
  const busy=Boolean(key && loaded.key!==key && failedKey!==key);
  const {categories,results,count,page:visiblePage}=key ? loaded.data : initial;
  useEffect(()=>{
    if (!key) return;
    const controller=new AbortController();
    const timer=window.setTimeout(async()=>{
      try {
        const url="/api/knowledge"+key+"&lang="+locale;
        const response=await fetch(url,{signal:controller.signal});
        if (!response.ok) throw Error("Knowledge unavailable");
        const data:KnowledgeResult=await response.json();
        if (!controller.signal.aborted) {setLoaded({key,data});setFailedKey(null);}
      } catch {
        if (!controller.signal.aborted) setFailedKey(key);
      }
    },130);
    return ()=>{window.clearTimeout(timer);controller.abort();};
  },[key,locale]);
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
  const topics = categories.map((name,id) => ({name,id}));
  return (
    <>
      <Section id="articles">
        <header className="knowledge-heading"><h1>{t("Kunnskap", "Knowledge")}</h1></header>
        <nav className="knowledge-start" aria-label={t("Start med et mål", "Start with a goal")}>
          <Link href={publicHref("/virtual-staging",locale)}>{t("Style en bolig for salg", "Stage a listing")}</Link>
          <Link href={publicHref("/contact",locale)+"?topic=sales"}>{t("Planlegg en oppussing", "Plan a renovation")}</Link>
        </nav>
        <div className="knowledge-layout">
        <aside className="knowledge-filters" aria-label={t("Søk og filtre", "Search and filters")}>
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
        <div className="resource-kinds" role="group" aria-label={t("Ressurstype", "Resource type")}>
          {([undefined, "guide", "study"] as const).map(type => <button key={type ?? "all"} type="button" aria-pressed={kind === type}
            onClick={() => update({kind: type, topic:filter, page:0, query})}>
            {type === "guide" ? t("Praktiske guider", "Practical guides") : type === "study" ? t("Bildestudier", "Visual studies") : t("Alle ressurser", "All resources")}
          </button>)}
        </div>
        <nav aria-label={t("Filtrer på tema", "Filter by topic")}>
          <h2>{t("Temaer", "Topics")}</h2>
          {[{id:-1,name:t("Alle temaer", "All topics")},...topics].map(({id,name}) =>
            <button key={id} type="button" aria-pressed={filter===id} onClick={()=>update({query,topic:id,page:0})}>{name}</button>)}
        </nav>
        </aside>
        <div className="knowledge-results" aria-busy={busy}>
        <h2>{t("Guider og bildestudier", "Guides and visual studies")}</h2>
        {failedKey===key && <p role="alert">{t("Søket kunne ikke lastes. Endre søket og prøv igjen.","Search could not load. Change the search and try again.")}</p>}
        <div className="mp-reads">
          {results.map((a) => (
            <article key={a.id} className="mp-read">
              <Link href={publicHref("/resources/" + a.id, locale) + knowledgeSearch({query, topic: filter, page: visiblePage, kind})}>
                <span className="mp-read-image">
                  <Photo name={a.image} />
                </span>
                <span className="mp-read-copy">
                  <small>{a.kind==="guide" ? t("Guide", "Guide") : t("Bildestudie", "Visual study")} · {categories[a.tags[0]]}</small>
                  <strong>{a.name}</strong>
                  <u>{a.kind==="guide" ? t("Les guiden", "Read guide") : t("Se bildestudien", "View visual study")}</u>
                </span>
              </Link>
            </article>
          ))}
        </div>
        <StudyPagination page={visiblePage} count={count} locale={locale} move={(next) => update({query, topic: filter, page: next})}/>
        {!busy && !results.length && (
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
        </div>
        </div>
      </Section>
    </>
  );
}
function Contact({ locale, t, newsletter = false, contactTopic }: PageContext) {
  const illustrations = ["feature-application","guide-budget","home-audience-property","guide-flow","feature-materials"];
  const paths = [
    [
      t("Produkthjelp", "Product support"),
      t(
        "Finn hjelp med arbeidsflytene i Studio.",
        "Find help with Studio workflows.",
      ),
    ],
    [
      t("Prosjektforespørsel", "Project enquiry"),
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
  const [subject, setSubject] = useState(Math.max(0,supportTopics.indexOf(supportTopics.find(value => value === contactTopic) ?? "sales")));
  return (
    <>
      <section className="contact-envelope" id="contact-form" aria-labelledby="contact-title">
        <div className="contact-sheet">
          <div className="contact-writing">
            <header>
            <p className="mp-kicker">{paths[subject][0]}</p>
              <h1 id="contact-title">{t("Fra idé til virkelighet", "From imagination to reality")}</h1>
              <p>{t("Vi gjør ideer til digitale design og hjelper deg gjerne med å bygge ditt.", "We turn ideas into digital designs and would love to help you build yours.")}</p>
              <a className="contact-topic-jump" href="#contact-paths">{t("Bytt tema", "Change topic")} <span aria-hidden="true">↘</span></a>
            </header>
            <SupportForm locale={locale} topic={supportTopics[subject]} newsletter={newsletter}/>
          </div>
          <aside className="contact-desk" aria-labelledby="contact-topic-title">
            <div id="contact-paths">
              <h2 id="contact-topic-title">{t("Hva gjelder det?", "How can we help?")}</h2>
              <nav className="mp-contact-paths contact-topic-list" aria-labelledby="contact-topic-title">
                {paths.map(([name, hint], i) => (
                  <a href="#contact-form" aria-current={subject === i ? "true" : undefined} onClick={() => setSubject(i)} key={name}>
                    <Photo name={"editorial/"+illustrations[i]} className="vn-contact-path-photo" />
                    <span><strong>{name}</strong><span className="contact-hint">{hint}</span></span><b aria-hidden="true">↗</b>
                  </a>
                ))}
              </nav>
            </div>
            <p className="contact-location">{t("VastuNord · Asker, Norge", "VastuNord · Asker, Norway")}
              <br/><a href={"mailto:" + billingMerchant.supportEmail}>{billingMerchant.supportEmail}</a></p>
          </aside>
        </div>
      </section>
      <FaqLink locale={locale} />
    </>
  );
}
export function MarketingPages({
  locale,
  page,
  newsletter = false,
  contactTopic,
  knowledge,
}: {
  locale: Locale;
  page: string;
  authReady?: boolean;
  newsletter?: boolean;
  contactTopic?: string | string[];
  knowledge?: KnowledgeResult;
}) {
  const t: T = (nb, en) => (locale === "en" ? en : nb);
  if (page === "resources" && knowledge) return <div className="mp-pages resource-index"><Resources locale={locale} t={t} initial={knowledge}/></div>;
  const views: Record<string, ComponentType<PageContext>> = {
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
