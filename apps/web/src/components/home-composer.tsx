"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import { GuestBatch } from "./guest-batch";
import { StudioDictation } from "./studio-dictation";
import { guestRenderRatios, maxRenderBatch } from "@/lib/render-entitlement";
import { usePromptImprovement } from "./use-prompt-improvement";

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

function ComposerDialog({ id, title, triggerContent, triggerLabel, disabled, closeLabel, children, action = false, beforeOpen, triggerClass = "" }: {
  id: string; title: string; triggerContent: ReactNode; triggerLabel?: string; disabled?: boolean;
  closeLabel: string; children: ReactNode; action?: boolean; beforeOpen?: () => boolean; triggerClass?: string;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    if (!open || !panel.current || !trigger.current) return;
    const dialog = panel.current;
    const button = trigger.current;
    function position() {
      const anchor = button.getBoundingClientRect();
      const gap = 10;
      dialog.style.left = Math.max(gap, Math.min(anchor.left, window.innerWidth - dialog.offsetWidth - gap)) + "px";
      dialog.style.top = Math.max(gap, Math.min(anchor.top - dialog.offsetHeight - gap, window.innerHeight - dialog.offsetHeight - gap)) + "px";
    }
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open]);
  return <>
    <button type="button" ref={trigger} className={action ? "home-generate" : "composer-pill " + triggerClass} disabled={disabled}
      aria-label={triggerLabel} aria-haspopup="dialog" aria-expanded={open} aria-controls={id}
      onClick={() => { if (beforeOpen && !beforeOpen()) return; panel.current?.showModal(); setOpen(true); }}>
      {triggerContent}
    </button>
    <dialog ref={panel} id={id} className="composer-dialog" aria-labelledby={id + "-title"}
      onClose={() => setOpen(false)}
      onClick={e => {
        if (e.target !== panel.current) return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) panel.current.close();
      }}>
      <header><h2 id={id + "-title"}>{title}</h2>
        <button type="button" className="dialog-close" onClick={() => panel.current?.close()} aria-label={closeLabel}>×</button>
      </header>
      {children}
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

export function HomeComposer({ locale, value, change, chooseImages, pasteImages, limit, thumbnails, renderFiles, guestSitekey, images, reading, improveEnabled }: {
  locale: Locale; value: string; change: (v: string) => void; chooseImages: () => void;
  images: string[]; reading: boolean; improveEnabled: boolean; pasteImages?: () => void; limit: number; thumbnails: ReactNode; renderFiles?: File[]; guestSitekey?:string;
}) {
  const en = locale === "en";
  const [model, setModel] = useState<(typeof models)[number]>(guestSitekey ? models[1] : models[0]);
  const [ratio, setRatio] = useState("Auto");
  const [quality, setQuality] = useState(guestSitekey ? (en ? "Native resolution" : "Original oppløsning") : "HD");
  const [outputs, setOutputs] = useState("1");
  const [focus, setFocus] = useState(false);
  const [hint, setHint] = useState(0);
  const editor = useRef<HTMLTextAreaElement>(null);
  const prompts = examples[locale];
  const { improve, edit, undo, canUndo, busy, message } = usePromptImprovement(value, change, locale, improveEnabled, 4000, true);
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
  const improveLabel = en ? "Improve your prompt with Prana" : "Forbedre teksten med Prana";
  const briefTitle = en ? "Your design brief" : "Din designidé";
  const status = en ? "This is a local design brief. Image rendering is currently unavailable." : "Dette er et lokalt designutkast. Bildegenerering er for tiden utilgjengelig.";
  function downloadBrief() {
    const body = [briefTitle, value.trim(), selected, ...images, status].filter(Boolean).join("\n\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = en ? "VastuNord-design-brief.txt" : "VastuNord-designutkast.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <>
    <div className="home-brief-tools">
      {thumbnails}
      <div className="composer-field">
        <textarea id="home-brief" ref={editor} aria-label={prompts[0]} placeholder={prompts[0]} rows={1}
          maxLength={4000} value={value} onChange={e => edit(e.target.value)}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}/>
        {!focus && !value && <span key={hint} className="composer-hint" aria-hidden="true">{prompts[hint]}</span>}
      </div>
      <ComposerDialog id="composer-upload" title={uploadLabel} closeLabel={closeLabel} triggerClass="composer-upload"
        triggerLabel={uploadLabel} disabled={reading || images.length >= limit}
        triggerContent={<span aria-hidden="true">+</span>}>
        <form method="dialog" className="composer-upload-options">
          <button onClick={chooseImages}>{en ? "Upload images" : "Last opp bilder"}</button>
          {pasteImages && <button onClick={pasteImages}>{en ? "Paste screenshot" : "Lim inn skjermbilde"}</button>}
        </form>
        <small>{en ? "You can also paste directly into the prompt." : "Du kan også lime inn direkte i tekstfeltet."}</small>
      </ComposerDialog>
      <ComposerDialog id="composer-model" title={en ? "Model" : "Modell"} triggerClass="composer-model"
        triggerLabel={(en ? "Model" : "Modell") + " · Prajñā " + model.tier} closeLabel={closeLabel}
        triggerContent={<><ModelIcon path={model.icon}/><span>Prajñā <span className="composer-tier">{model.tier}</span></span><i className="composer-chevron"/></>}>
        <p className="model-note">{guestSitekey ? (en ? "Prajñā Lite is available for private rendering." : "Prajñā Lite er tilgjengelig for privat generering.") : (en ? "Choose a model for your design brief." : "Velg en preferanse for designutkastet ditt.")}</p>
        <form method="dialog" className="model-options">
          {models.map(option => <button key={option.tier} className="model-option" disabled={Boolean(guestSitekey && option.tier!=="Lite")} onClick={() => setModel(option)} aria-pressed={model === option}>
            <ModelIcon path={option.icon}/>
            <span><strong>Prajñā {option.tier}</strong><small>{guestSitekey && option.tier!=="Lite" ? (en?"Unavailable":"Utilgjengelig") : en ? option.en : option.nb}</small></span>
            {model === option && <span className="model-check" aria-hidden="true">✓</span>}
          </button>)}
        </form>
      </ComposerDialog>
      <ComposerDialog id="composer-settings" title={settings} closeLabel={closeLabel} triggerClass="composer-settings"
        triggerLabel={settings + " · " + ratio + " · " + quality + " · " + outputs + " " + imageLabel}
        triggerContent={<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 8h9m4 0h3M4 16h3m4 0h9M13 5v6M7 13v6"/></svg>}>
        <Choices label={en ? "Aspect ratio" : "Sideforhold"} options={guestSitekey ? [...guestRenderRatios] : ["Auto", "1:1", "4:5", "3:4", "16:9", "9:16"]} value={ratio} change={setRatio} ratios/>
        {guestSitekey ? <p>{quality}</p> : <Choices label={en ? "Quality" : "Kvalitet"} options={["HD", "2K", "4K"]} value={quality} change={setQuality}/>}
        <Choices label={en ? "Outputs" : "Antall bilder"} options={Array.from({length:maxRenderBatch},(_,i)=>String(i+1))} value={outputs} change={setOutputs}/>
      </ComposerDialog>
      <div className="composer-prana">
        <button className="composer-pill composer-improve" type="button" aria-label={improveLabel}
          aria-busy={busy} aria-disabled={!improveEnabled || busy} onClick={() => {
            if (!improveEnabled || busy) return;
            if (value.trim().length < 3) editor.current?.focus();
            else void improve();
          }}>
          <Image alt="" width={38} height={38} src="/brand/prana.svg" unoptimized/>
        </button>
        <span className="prana-tooltip" aria-hidden="true">{improveEnabled ? improveLabel : (en ? "Prana is currently unavailable" : "Prana er for tiden utilgjengelig")}</span>
      </div>
      <ComposerDialog action id="composer-review" title={briefTitle} closeLabel={closeLabel}
        disabled={reading || busy} beforeOpen={() => {
          if (guestSitekey || value.trim() || images.length) return true;
          const field = editor.current;
          field?.focus();
          field?.setCustomValidity(en ? "Describe an idea or add an image to start your brief." : "Beskriv en idé eller legg til et bilde for å starte utkastet.");
          field?.reportValidity();
          field?.setCustomValidity("");
          return false;
        }}
        triggerContent={<>{guestSitekey ? (en?"Render":"Generer") : en ? "Explore" : "Utforsk"} <span aria-hidden="true">↗</span></>}>
        {value.trim() && <p className="review-prompt">{value.trim()}</p>}
        <p>{selected}</p>
        {images.length > 0 && <ul>{images.map((name, i) => <li key={i}>{name}</li>)}</ul>}
        {guestSitekey && renderFiles ? <GuestBatch key={JSON.stringify([value,ratio,outputs,images])} en={en}
          sitekey={guestSitekey} files={renderFiles} prompt={value} ratio={ratio} count={Number(outputs)}/>
          : <><p>{status}</p><button type="button" className="review-download" onClick={downloadBrief}>{en ? "Download brief" : "Last ned utkast"}</button></>}
      </ComposerDialog>
    </div>
    {guestSitekey && <StudioDictation en={en} append={words=>edit([value,words].filter(Boolean).join(" ").slice(0,4000))}/>}
    {canUndo && <div className="composer-feedback" role="status">{en ? "Prana refined your prompt." : "Prana har forbedret teksten."} <button type="button" onClick={undo}>{en ? "Undo" : "Angre"}</button></div>}
    {message && <p className="composer-feedback" role="status">{message}</p>}
  </>;
}
