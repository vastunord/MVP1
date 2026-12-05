"use client";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { publicHref, type Locale } from "@/lib/i18n";
import { faqCategories, faqEntries } from "@/lib/marketing-faq";
import { FaqMark } from "./faq-mark";
import "./story-faq.css";

const covers = {
  "getting-started":"tour-living", results:"home-tone-comparison", privacy:"study-cabin",
  rights:"home-audience-property", billing:"home-audience-design", free:"feature-triptych-light", build:"feature-application",
};
const groups = {...faqCategories, free:["Gratis visualisering","Free visualization"], build:["Fra idé til bygg","From concept to construction"]};
const additional = [
  {id:"free-studio", category:"free", policyPath:"/features", nb:{question:"Hva er gratis?",answer:"Du kan utforske Studio gratis. Når det finnes ledig finansiert kapasitet, dekker VastuNord kostnaden for støttede visualiseringer."},en:{question:"What can I try for free?",answer:"You can explore Studio for free. When funded capacity is available, VastuNord covers the cost of supported visualizations."}},
  {id:"partnership-model", category:"free", policyPath:"/contact", nb:{question:"Hvordan skal tjenesten finansieres?",answer:"Målet er samarbeid med dem som bygger og pusser opp. Et eventuelt honorar eller en provisjon må avklares før du inngår en egen avtale."},en:{question:"How does the service work?",answer:"Our aim is to work with builders and renovation companies. Any fee or commission would be explained before you choose a separate agreement."}},
  {id:"build-brief", category:"build", policyPath:"/contact", nb:{question:"Hvordan tar jeg ideen videre?",answer:"Velg en visualisering og noter hva du vil beholde. Send oss en prosjektforespørsel med land, romtype og prioriteringer. En lokal fagperson må vurdere mål, konstruksjon og tillatelser."},en:{question:"How do I take an idea to a builder?",answer:"Choose a concept and note what you want to keep. Send a project enquiry with your country, room type and priorities. A local professional needs to verify dimensions, structure and permissions."}},
];
const entries=[...faqEntries.filter(entry=>entry.publishable),...additional];
const homepageTopics = ["upload","time","quality","geometry","training","gdpr","source","support"];

export function HomepageFaq({locale}:{locale:Locale}) {
  const en=locale==="en", lang=en?"en":"nb";
  return <div className="vn-home-faq">
    <details>
      <summary>{en?"How do I get my render?":"Hvordan får jeg bildet mitt?"}</summary>
      <p>{en?"You get five free renders after verifying your email. When your balance reaches zero, you can request more for review. When your designs are ready, look for a VastuNord email with previews and a private link to read or download your design catalogue.":"Du får fem gratis genereringer etter at du har bekreftet e-postadressen. Når saldoen er brukt opp, kan du be om flere til vurdering. Når bildene er klare, får du en e-post fra VastuNord med forhåndsvisninger og en privat lenke til designkatalogen."}</p>
    </details>
    {faqEntries.filter(entry=>entry.publishable && homepageTopics.includes(entry.id)).map(entry=><details key={entry.id}>
      <summary>{entry[lang].question}</summary>
      <p>{entry[lang].answer}</p>
    </details>)}
  </div>;
}

export function MarketingFaq({locale,embedded=false}:{locale:Locale;embedded?:boolean}) {
  const en=locale==="en", lang=en?"en":"nb";
  const [query,setQuery]=useState("");
  const [selected,setSelected]=useState("");
  const [sound,setSound]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const audio=useRef<AudioContext|null>(null);
  const result=entries.filter(row=>(row[lang].question+" "+row[lang].answer+" "+groups[row.category as keyof typeof groups][en?1:0]).toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale)));
  const article=entries.find(row=>row.id===selected);
  const siblings=result.filter(row=>row.category===article?.category);
  const Heading=embedded?"h2":"h1";
  function choose(id:string){
    setSelected(id);
    if(!dialog.current?.open)dialog.current?.showModal();
    if(sound && typeof AudioContext!=="undefined"){
      try{
        const ctx=audio.current??=new AudioContext();
        void ctx.resume().catch(()=>{});
        const note=ctx.createOscillator(),gain=ctx.createGain();
        note.connect(gain);gain.connect(ctx.destination);note.frequency.value=540;
        gain.gain.setValueAtTime(.025,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.12);
        note.start();note.stop(ctx.currentTime+.13);
      } catch { /* Browsers can disable audio independently. */ }
    }
  }
  return <article className="story-faq">
    <header><Heading><FaqMark/> FAQs</Heading>
      <input type="search" aria-label={en?"Search questions and answers":"Søk i spørsmål og svar"} placeholder={en?"Find a question…":"Finn et spørsmål …"} value={query} onChange={e=>setQuery(e.target.value)}/>
      <button className="faq-sound" type="button" aria-pressed={sound} onClick={()=>setSound(!sound)}>{en?"Sound":"Lyd"} {sound?"♪":"○"}</button>
    </header>
    <div className="faq-collage" data-filtered={Boolean(query.trim())}>
      {!query.trim() && <div className="faq-loose-prints" aria-hidden="true">
        {["home-mosaic-wood","home-mosaic-garden","home-direction-frame","home-mosaic-light","home-direction-material","home-mosaic-warm"].map(photo =>
          <span key={photo}><Image unoptimized fill sizes="(max-width:600px) 26vw, 13vw" src={"/reference/editorial/"+photo+".webp"} alt=""/></span>)}
      </div>}
      {Object.entries(groups).map(([key,names])=>{
      const items=result.filter(row=>row.category===key);if(!items.length)return null;
      return <button key={key} className="faq-tile" type="button" onClick={()=>choose(items[0].id)}>
        <span className="faq-print-photo"><Image unoptimized fill sizes="(max-width:640px) 45vw, 24vw" src={"/reference/editorial/"+covers[key as keyof typeof covers]+".webp"} alt=""/></span>
        <span className="faq-caption">{names[en?1:0]} <b aria-hidden="true">↗</b></span></button>;
    })}</div>
    {!result.length&&<p role="status">{en?"No matching questions.":"Ingen treff."} <button onClick={()=>setQuery("")}>{en?"Clear search":"Tøm søket"}</button></p>}
    <dialog ref={dialog} className="faq-reader" aria-labelledby="faq-question" onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      {article&&<div><button type="button" className="faq-close" aria-label={en?"Close":"Lukk"} onClick={()=>dialog.current?.close()}>×</button>
        <Image unoptimized width={700} height={220} src={"/reference/editorial/"+covers[article.category as keyof typeof covers]+".webp"} alt=""/>
        <section key={article.id}><label>{en?"Choose a question":"Velg spørsmål"}<select value={selected} onChange={e=>choose(e.target.value)}>{siblings.map(item=><option key={item.id} value={item.id}>{item[lang].question}</option>)}</select></label>
        <h2 id="faq-question">{article[lang].question}</h2><p>{article[lang].answer}</p>
        {article.id!=="studio" && <Link href={publicHref(article.policyPath,locale)}>{en?"Read more":"Les mer"} ↗</Link>}</section></div>}
    </dialog>
  </article>;
}
