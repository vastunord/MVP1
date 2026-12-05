"use client";

import { PranaMark } from "./prana-mark";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import { GuestBatch, savedActiveBatch } from "./guest-batch";
import { StudioDictation } from "./studio-dictation";
import { guestRenderRatios, maxRenderBatch } from "@/lib/render-entitlement";
import { usePromptImprovement } from "./use-prompt-improvement";
import { publicHref } from "@/lib/i18n";
import { RenderRework, type ReworkDraft } from "./render-rework";
import { projectRequirementsLimit, revisionBriefLimit } from "@/lib/studio-project-brief";

const examples = {
  en: ["What would you like to transform today?", "Create a Scandinavian living room", "Reimagine this kitchen renovation", "Stage this property for sale", "Visualize my dream cabin", "Transform this floor plan into a modern home", "Explore a luxury Nordic interior"],
  "nb-NO": ["Hva vil du forandre i dag?", "Skap en skandinavisk stue", "Se kjøkkenet på en ny måte", "Style boligen for salg", "Visualiser drømmehytta mi", "Gjør denne plantegningen til et moderne hjem", "Utforsk et luksuriøst nordisk interiør"],
};

const models = [
  { tier: "Auto", en: "Automatically selects the best model", nb: "Velger automatisk den best egnede modellen", icon: "M15.5 16C11 20 5 21 4 17.5S7 8 11 6M19 10c1 3-2 8-6 10M16 3l1.3 3.7L21 8l-3.7 1.3L16 13l-1.3-3.7L11 8l3.7-1.3L16 3Z" },
  { tier: "Lite", en: "Fast concept exploration", nb: "Rask utforsking av konsepter", icon: "M4 20 16 8M7 17c-2-5 1-10 6-12 2-.8 4-1 7-1-.3 4-1.6 8-4.4 10.7-2.3 2.1-5 2.7-8.6 2.3ZM11 13h5" },
  { tier: "Medium", en: "Balanced quality", nb: "Balansert kvalitet", icon: "m3 9 9-5 9 5-9 5-9-5Zm1 6 8 5 8-5" },
  { tier: "High", en: "Higher design intelligence", nb: "Mer avansert designforståelse", icon: "m4 7 8-4 8 4v10l-8 4-8-4V7Zm0 0 8 4 8-4m-8 4v10M8 5l8 4v10M4 12l8 4 8-4" },
  { tier: "Ultra", en: "Maximum realism", nb: "Maksimal realisme", icon: "m12 3 9 7-9 11-9-11 9-7ZM3 10h18M12 3l-4 7 4 11 4-11-4-7Z" },
] as const;

function ModelIcon({ path }: { path: string }) {
  return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round"><path d={path}/></svg>;
}

function RenderIcon() {
  return <svg className="home-render-icon" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" strokeLinecap="round">
    <path d="M14 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8"/>
    <path d="M6.5 14 12 10l5.5 4M8 13v4.5h8V13m-5.5 4.5v-3h3v3M19 2l.8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8L19 2Z"/>
  </svg>;
}

function ComposerDialog({ id, title, triggerContent, triggerLabel, disabled, closeLabel, children, action = false,
  beforeOpen, triggerClass = "", compact = false, restoreBatch = false, reworkId, describedBy }: {
  id: string; title: string; triggerContent: ReactNode; triggerLabel?: string; disabled?: boolean;
  closeLabel: string; children: ReactNode | ((open:boolean)=>ReactNode); action?: boolean; beforeOpen?: () => boolean; triggerClass?: string; compact?: boolean;
  restoreBatch?:boolean;
  reworkId?:string;
  describedBy?:string;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(()=>{
    const requested=new URLSearchParams(location.search).get("rework");
    if (!restoreBatch || (requested && requested!==reworkId)) return;
    const frame=requestAnimationFrame(()=>{
      try {
        if (savedActiveBatch(reworkId) && panel.current && !panel.current.open) {panel.current.showModal();setOpen(true);}
      } catch {}
    });
    return ()=>cancelAnimationFrame(frame);
  },[restoreBatch,reworkId]);
  useLayoutEffect(() => {
    if (!open || !panel.current || !trigger.current) return;
    const dialog = panel.current;
    const button = trigger.current;
    function position() {
      const anchor = button.getBoundingClientRect();
      const gap = 10;
      dialog.style.left = Math.max(gap, Math.min((compact && window.innerWidth > 700 ? anchor.right - dialog.offsetWidth : anchor.left), window.innerWidth - dialog.offsetWidth - gap)) + "px";
      dialog.style.top = Math.max(gap, Math.min(anchor.top - dialog.offsetHeight - gap, window.innerHeight - dialog.offsetHeight - gap)) + "px";
    }
    position();
    const bounds=new ResizeObserver(position);
    bounds.observe(dialog);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      bounds.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open,compact]);
  return <>
    <button type="button" ref={trigger} className={action ? "home-generate" : "composer-pill " + triggerClass} disabled={disabled}
      aria-label={triggerLabel} aria-haspopup="dialog" aria-expanded={open} aria-controls={id} aria-describedby={describedBy}
      onClick={() => { if (beforeOpen && !beforeOpen()) return; panel.current?.showModal(); setOpen(true); }}>
      {triggerContent}
    </button>
    <dialog ref={panel} id={id} className={compact ? "composer-dialog composer-verify" : "composer-dialog"} aria-labelledby={compact ? undefined : id + "-title"} aria-label={compact ? title : undefined}
      onClose={() => setOpen(false)}
      onClick={e => {
        if (e.target !== panel.current) return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) panel.current.close();
      }}>
      <header>{!compact && <h2 id={id + "-title"}>{title}</h2>}
        <button type="button" className="dialog-close" onClick={() => panel.current?.close()} aria-label={closeLabel}>×</button>
      </header>
      {typeof children==="function" ? children(open) : children}
    </dialog>
  </>;
}

function Choices({ label, options, value, change, ratios = false }: {
  label: string; options: string[]; value: string; change: (value: string) => void; ratios?: boolean;
}) {
  return <fieldset className={ratios ? "composer-ratios" : "composer-options"}>
    <legend>{label}</legend><div>{options.map(option => <label key={option}>
      <input type="radio" name={label} checked={option === value} onChange={() => change(option)}/>
      {ratios && <i aria-hidden="true" style={{ aspectRatio: option === "Auto" ? "1" : option.replace(":", "/") }}/>}
      {option}
    </label>)}</div>
  </fieldset>;
}

export function HomeComposer({ locale, value, change, chooseImages, limit, thumbnails, renderFiles, guestSitekey, mailboxSitekey, images,
  attachmentKeys, reading, improveEnabled, setPriorCount, renderOnly = false, controlled = false }: {
  locale: Locale; value: string; change: (v: string) => void; chooseImages: () => void;
  images: string[]; attachmentKeys:string[];reading: boolean; improveEnabled: boolean; limit: number; thumbnails: ReactNode;
  renderFiles?: File[]; guestSitekey?:string;mailboxSitekey?:string;setPriorCount:(count:number)=>void;renderOnly?:boolean;
  controlled?:boolean;
}) {
  const en = locale === "en";
  const availability = controlled && guestSitekey
    ? (en ? "Rendering is in limited testing. An invited email address is required." : "Bildegenerering er under begrenset testing. Du trenger en invitert e-postadresse.")
    : renderOnly && !guestSitekey
      ? (en ? "Rendering is currently unavailable. You can still draft a brief." : "Bildegenerering er for tiden utilgjengelig. Du kan fortsatt lage et utkast.")
      : "";
  const [model, setModel] = useState<(typeof models)[number]>(guestSitekey ? models[1] : models[0]);
  const [ratio, setRatio] = useState("Auto");
  const [quality, setQuality] = useState(guestSitekey ? (en ? "Native resolution" : "Original oppløsning") : "HD");
  const [outputs, setOutputs] = useState("1");
  const [focus, setFocus] = useState(false);
  const [hint, setHint] = useState(0);
  const [accepted,setAccepted]=useState<string|null>(null);
  const [draft,setDraft]=useState<ReworkDraft|null>(null);
  const [requirements,setRequirements]=useState("");
  const [requirementsOpen,setRequirementsOpen]=useState(false);
  const [useHistory,setUseHistory]=useState(false);
  const [priorIds,setPriorIds]=useState<string[]>([]);
  const historyRevision=useHistory ? draft?.project?.revision : undefined;
  const briefLimit=requirements.trim() || historyRevision ? revisionBriefLimit : 4000;
  const tooLong=value.trim().length>briefLimit;
  const revision=JSON.stringify([locale,value,attachmentKeys,priorIds,draft?.id,ratio,outputs,model.tier,requirements,historyRevision]);
  const allowed=accepted===revision;
  const editor = useRef<HTMLTextAreaElement>(null);
  const prompts = examples[locale];
  function changeBrief(text:string) {setAccepted(null);change(text);}
  const { improve, edit, undo, canUndo, busy, message } = usePromptImprovement(value, changeBrief, locale, improveEnabled, briefLimit, true);
  const selectPrior=useCallback((ids:string[])=>{
    setAccepted(null);setPriorIds(ids);setPriorCount(ids.length);
  },[setPriorCount]);
  const restore=useCallback((next:ReworkDraft)=>{
    setDraft(next);setRatio(next.ratio);change(next.brief);setRequirements(next.project?.requirements ?? "");setUseHistory(false);
    setRequirementsOpen(false);
    selectPrior([next.asset]);
  },[change,selectPrior]);
  useEffect(() => {
    if (focus || value) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && editor.current?.closest(".hero-aperture")?.querySelector('.hero-light[data-moving="true"]'))
        setHint(index => (index + 1) % prompts.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [focus, value, prompts.length]);
  useLayoutEffect(() => {
    const field = editor.current;
    if (!field) return;
    function size() {
      if (!field) return;
      field.style.height = "";
      if (value) field.style.height = Math.min(field.scrollHeight, 208) + "px";
    }
    size();
    window.addEventListener("resize", size);
    return () => window.removeEventListener("resize", size);
  }, [value]);
  const closeLabel = en ? "Close" : "Lukk";
  const settings = en ? "Image settings" : "Bildeinnstillinger";
  const imageLabel = en ? (outputs === "1" ? "image" : "images") : (outputs === "1" ? "bilde" : "bilder");
  const uploadLabel = en ? "Add images" : "Legg til bilder";
  const selected = "Prajñā " + model.tier + " · " + ratio + " · " + quality + " · " + outputs + " " + imageLabel;
  const improveLabel = en ? "Improve your prompt with Prāṇa" : "Forbedre teksten med Prāṇa";
  const briefTitle = en ? "Your design brief" : "Din designidé";
  const status = en ? "This is a local design brief. Image rendering is currently unavailable." : "Dette er et lokalt designutkast. Bildegenerering er for tiden utilgjengelig.";
  function downloadBrief() {
    const body = [briefTitle, value.trim(), requirements.trim() && `${en?"Project requirements":"Prosjektkrav"}\n${requirements.trim()}`,
      ...(historyRevision ? draft?.project?.entries.map(entry=>entry.brief) ?? [] : []),selected, ...images, status].filter(Boolean).join("\n\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = en ? "VastuNord-design-brief.txt" : "VastuNord-designutkast.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <>
    <RenderRework en={en} sitekey={mailboxSitekey} files={images.length} draft={draft} selection={priorIds}
      restore={restore} select={selectPrior} clear={()=>{setDraft(null);selectPrior([]);setRequirements("");setUseHistory(false);}}/>
    <div className="home-brief-tools">
      {thumbnails}
      <div className="composer-field">
        <textarea id="home-brief" ref={editor} aria-label={prompts[0]} placeholder={prompts[0]} rows={1}
          maxLength={briefLimit} value={value} onChange={e => edit(e.target.value)}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}/>
        {!focus && !value && <span key={hint} className="composer-hint" aria-hidden="true">{prompts[hint]}</span>}
      </div>
      <details className="home-project-brief" open={requirementsOpen} onToggle={event=>setRequirementsOpen(event.currentTarget.open)}>
        <summary>{en?"Project requirements":"Prosjektkrav"}{requirements.trim() && <span aria-hidden="true"> · ✓</span>}</summary>
        <label htmlFor="home-project-requirements">{en?"What should stay the same across renders?":"Hva skal være likt fra bilde til bilde?"}</label>
        <textarea id="home-project-requirements" rows={2} value={requirements} maxLength={projectRequirementsLimit}
          placeholder={en?"For example, keep the fireplace and use oak flooring":"For eksempel: Behold peisen og bruk eikegulv"}
          onChange={event=>{setAccepted(null);setRequirements(event.target.value);}}/>
        <p>{en?"We send these requirements with this render and restore them when you rework it from its private result. You can choose whether to include earlier changes. Leave out personal details.":"Vi sender kravene med denne genereringen og henter dem frem når du bearbeider bildet fra den private resultatvisningen. Du velger om du vil ta med tidligere endringer. Unngå personopplysninger."}</p>
        {draft?.project && <div className="home-project-history">
          <label><input type="checkbox" checked={useHistory} onChange={event=>{setAccepted(null);setUseHistory(event.target.checked);}}/>
            {en?"Include excerpts from earlier changes":"Ta med utdrag fra tidligere endringer"}</label>
          <ol tabIndex={0} aria-label={en?"Earlier changes":"Tidligere endringer"}>{draft.project.entries.map(entry=><li key={entry.id}>{entry.brief}</li>)}</ol>
        </div>}
      </details>
      {tooLong && <p className="home-project-length" role="status">{en?`Shorten this request to ${briefLimit} characters to include project context.`:`Kort ned forespørselen til ${briefLimit} tegn for å ta med prosjektkonteksten.`}</p>}
      <div className="home-composer-toolbar">
        <button type="button" className="composer-pill composer-upload" aria-label={uploadLabel} title={uploadLabel}
          disabled={reading || images.length+priorIds.length>=limit} onClick={chooseImages}><span aria-hidden="true">+</span></button>
        <ComposerDialog id="composer-model" title={en ? "Model" : "Modell"} triggerClass="composer-model"
          triggerLabel={(en ? "Model" : "Modell") + " · Prajñā " + model.tier} closeLabel={closeLabel}
          triggerContent={<><ModelIcon path={model.icon}/><span>Prajñā <span className="composer-tier">{model.tier}</span></span><i className="composer-chevron"/></>}>
          <form method="dialog" className="model-options">
            {models.map(option => <button key={option.tier} className="model-option" disabled={Boolean(guestSitekey && option.tier!=="Lite")} onClick={() => setModel(option)} aria-pressed={model === option}>
              <ModelIcon path={option.icon}/>
              <strong title={en?option.en:option.nb}>Prajñā {option.tier}</strong>
              {model === option && <span className="model-check" aria-hidden="true">✓</span>}
            </button>)}
          </form>
        </ComposerDialog>
        <ComposerDialog id="composer-settings" title={settings} closeLabel={closeLabel} triggerClass="composer-settings"
          triggerLabel={settings + " · " + ratio + " · " + quality + " · " + outputs + " " + imageLabel}
          triggerContent={<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 8h9m4 0h3M4 16h3m4 0h9M13 5v6M7 13v6"/></svg>}>
          <Choices label={en ? "Aspect ratio" : "Sideforhold"} options={guestSitekey ? [...guestRenderRatios] : ["Auto", "1:1", "4:5", "3:4", "16:9", "9:16"]} value={ratio}
            change={next=>{setAccepted(null);setRatio(next);}} ratios/>
          {guestSitekey ? <p>{quality}</p> : <Choices label={en ? "Quality" : "Kvalitet"} options={["HD", "2K", "4K"]} value={quality} change={setQuality}/>}
          <Choices label={en ? "Outputs" : "Antall bilder"} options={Array.from({length:maxRenderBatch},(_,i)=>String(i+1))} value={outputs}
            change={next=>{setAccepted(null);setOutputs(next);}}/>
        </ComposerDialog>
        <div className="home-render-actions">
          <StudioDictation compact en={en} append={words=>edit([value,words].filter(Boolean).join(" ").slice(0,4000))}/>
          <div className="composer-prana">
            <button className="composer-pill composer-improve" type="button" aria-label={improveLabel}
              aria-busy={busy} aria-disabled={!improveEnabled || busy || !allowed} onClick={() => {
                if (!improveEnabled || busy) return;
                if (!allowed) {document.getElementById("home-render-declaration")?.focus();return;}
                if (value.trim().length < 3) editor.current?.focus();
                else void improve();
              }}>
              <PranaMark size={36}/>
            </button>
            <span className="prana-tooltip" aria-hidden="true">{improveEnabled ? improveLabel : (en ? "Prāṇa is currently unavailable" : "Prāṇa er for tiden utilgjengelig")}</span>
          </div>
          {(guestSitekey || improveEnabled) && <div className="home-render-consent">
            <label className="home-render-agree">
              <input id="home-render-declaration" type="checkbox" checked={allowed}
                aria-describedby="home-render-permission" onChange={event=>setAccepted(event.target.checked ? revision : null)}/>
              <span className="sr-only">{en ? "I agree to the rendering terms" : "Jeg godtar vilkårene for bildegenerering"}</span>
            </label>
            <a href={renderOnly ? "#terms" : publicHref("/terms",locale)+"#render-processing"}
            aria-label={en ? "I agree · Terms of Use" : "Jeg godtar · Bruksvilkår"}>{en ? "I agree" : "Jeg godtar"}</a>
            <span id="home-render-permission" hidden>{en ? "Read the rendering consent in Terms of Use before agreeing. Changes to the draft require a new agreement." : "Les samtykket til bildegenerering i bruksvilkårene før du godtar. Endringer i utkastet krever nytt samtykke."}</span>
          </div>}
          <ComposerDialog action id="composer-review" title={guestSitekey ? (en?"Verify render":"Bekreft generering") : briefTitle} closeLabel={closeLabel} compact={Boolean(guestSitekey)} restoreBatch={Boolean(guestSitekey)} reworkId={draft?.id}
            describedBy={availability ? "home-render-availability" : undefined}
            disabled={reading || busy || tooLong || (Boolean(guestSitekey) && (!allowed || value.trim().length<3 || images.length+priorIds.length>limit))} beforeOpen={() => {
              if (guestSitekey ? value.trim().length>=3 : value.trim() || images.length) return true;
              const field = editor.current;
              field?.focus();
              field?.setCustomValidity(en ? "Describe an idea or add an image to start your brief." : "Beskriv en idé eller legg til et bilde for å starte utkastet.");
              field?.reportValidity();
              field?.setCustomValidity("");
              return false;
            }}
            triggerLabel={guestSitekey ? (en?"Render":"Generer") : en ? "Explore" : "Utforsk"}
            triggerContent={<><RenderIcon/><span>{guestSitekey ? (en?"Render":"Generer") : en ? "Explore" : "Utforsk"}</span></>}>
            {open=>guestSitekey && renderFiles ? <GuestBatch key={revision} en={en} open={open} permitted={allowed} controlled={controlled}
              sitekey={guestSitekey} files={renderFiles} prompt={value} ratio={ratio} count={Number(outputs)}
              parent={draft?.id} reworkEmail={draft?.verifiedEmail} priorIds={priorIds} requirements={requirements.trim()} historyRevision={historyRevision}/>
              : <>{value.trim() && <p className="review-prompt">{value.trim()}</p>}
                {requirements.trim() && <p className="review-prompt"><strong>{en?"Project requirements":"Prosjektkrav"}</strong>{"\n"}{requirements.trim()}</p>}
                <p>{selected}</p>{images.length>0 && <ul>{images.map((name,i)=><li key={i}>{name}</li>)}</ul>}<p>{status}</p><button type="button" className="review-download" onClick={downloadBrief}>{en ? "Download brief" : "Last ned utkast"}</button></>}
          </ComposerDialog>
        </div>
      </div>
    </div>
    {availability && <p id="home-render-availability" className="home-render-availability">{availability}</p>}
    {canUndo && <div className="composer-feedback" role="status">{en ? "Prāṇa refined your prompt." : "Prāṇa har forbedret teksten."} <button type="button" onClick={undo}>{en ? "Undo" : "Angre"}</button></div>}
    {message && <p className="composer-feedback" role="status">{message}</p>}
  </>;
}
