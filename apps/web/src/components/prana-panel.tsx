"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, useState } from "react";
import { publicHref, type Locale } from "@/lib/i18n";
import { guides } from "./workspace-experience-data";
import { PranaConsultation } from "./prana-consultation";
import { PranaFilm } from "./prana-film";
import { PranaMark } from "./prana-mark";
import { TopicChoices } from "./topic-choices";
import { homePanelHref } from "@/lib/homepage-surface";
import "./prana-panel.css";

const options = [
  {id:"ask", label:["Spør Prāṇa","Ask Prāṇa"], description:["Still et spørsmål om rommet ditt.","Ask a question about your space."], icon:"M4 5h16v11H9l-5 4z"},
  {id:"tips", label:["Hurtigtips","Quick Tips"], description:["Finn en idé til ditt neste steg.","Find an idea for your next step."], icon:"M9 16c0-3-3-3-3-7a6 6 0 0 1 12 0c0 4-3 4-3 7z M9.5 19h5 M11 22h2"},
  {id:"contact", label:["Kontakt oss","Contact us"], description:["Ta kontakt med VastuNord.","Get in touch with VastuNord."], icon:"M3 5h18v14H3z M3 6l9 7 9-7"},
  {id:"film", label:["Film","Film"], description:["Se filmer fra VastuNord.","Watch films from VastuNord."], icon:"M7 4l13 8-13 8z"},
] as const;

export function PranaPanel({ locale, enabled, filmId, dismiss, renderOnly = false }: {
  locale: Locale; enabled: boolean; filmId?: string; dismiss?:()=>void;renderOnly?:boolean;
}) {
  const lang = locale === "en" ? 1 : 0;
  const [view,setView] = useState<"ask"|"tips"|"film"|null>(null);
  const [topic,setTopic] = useState(0);
  const [allowed,setAllowed] = useState(false);
  const guide = guides[topic];
  const back = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  function go(next: typeof view) {
    const previous = view;
    setView(next);
    requestAnimationFrame(() => next ? back.current?.focus() : list.current?.querySelector<HTMLElement>('[data-choice="'+previous+'"]')?.focus());
  }
  return <div className="prana-content prana-hub">
    {!view && <div ref={list} className="prana-menu">
      <h2>{lang ? "How can we help?" : "Hva kan vi hjelpe deg med?"}</h2>
      {options.map(item => {
        const content = <><span className="prana-menu-icon">{item.id === "ask" ? <PranaMark/> : <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d={item.icon}/></svg>}</span>
          <span><strong>{item.label[lang]}</strong><small>{item.description[lang]}</small></span><span aria-hidden="true">›</span></>;
        const choice = item.id;
        return choice === "contact" ? renderOnly
          ? <a key={item.id} href={homePanelHref("contact",locale)}>{content}</a>
          : <Link key={item.id} href={publicHref("/contact",locale)} onClick={dismiss}>{content}</Link>
          : <button key={item.id} type="button" data-choice={item.id} onClick={()=>go(choice)}>{content}</button>;
      })}
    </div>}
    {view && <button ref={back} type="button" className="prana-back" onClick={()=>go(null)}>← {lang ? "All options" : "Alle valg"}</button>}
    <div hidden={view!=="ask"}><PranaConsultation key={locale} locale={locale} enabled={enabled} renderOnly={renderOnly}/></div>
    {view==="tips" && <><TopicChoices label={lang?"Choose a topic":"Velg tema"} options={guides.map((g,id)=>({id,name:g.topic[lang]}))} value={topic} onChange={setTopic}/>
      <article className="prana-guide-card"><Image src={"/reference/"+guide.image+".webp"} alt="" width={480} height={180} unoptimized/><div><h2>{guide.title[lang]}</h2><p>{guide.body[lang]}</p></div></article>
      {!renderOnly && <Link href={publicHref("/resources",locale)} onClick={dismiss}>{lang?"Browse guides":"Se alle guider"} ↗</Link>}</>}
    {view==="film" && <PranaFilm locale={locale} featured={filmId} playbackAllowed={allowed} allowPlayback={()=>setAllowed(true)}/>}
  </div>;
}
