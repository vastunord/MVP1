"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import { usePromptImprovement } from "./use-prompt-improvement";

const examples = {
  en: ["What would you like to transform today?", "Create a Scandinavian living room", "Reimagine this kitchen renovation", "Stage this property for sale", "Visualize my dream cabin", "Transform this floor plan into a modern home", "Explore a luxury Nordic interior"],
  "nb-NO": ["Hva vil du forandre i dag?", "Skap en skandinavisk stue", "Se kjøkkenet på en ny måte", "Style boligen for salg", "Visualiser drømmehytta mi", "Gjør denne plantegningen til et moderne hjem", "Utforsk et luksuriøst nordisk interiør"],
};

function ComposerDialog({ id, title, triggerContent, triggerLabel, disabled, closeLabel, children, action = false, beforeOpen }: {
  id: string; title: string; triggerContent: ReactNode; triggerLabel?: string; disabled?: boolean;
  closeLabel: string; children: ReactNode; action?: boolean; beforeOpen?: () => boolean;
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
    <button type="button" ref={trigger} className={action ? "home-generate" : "composer-pill"} disabled={disabled}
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

export function HomeComposer({ locale, value, change, chooseImages, images, reading, improveEnabled }: {
  locale: Locale; value: string; change: (v: string) => void; chooseImages: () => void;
  images: string[]; reading: boolean; improveEnabled: boolean;
}) {
  const en = locale === "en";
  const [ratio, setRatio] = useState("Auto");
  const [quality, setQuality] = useState("HD");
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
      field.style.height = "auto";
      field.style.height = Math.min(field.scrollHeight, 208) + "px";
    }
    size();
    window.addEventListener("resize", size);
    return () => window.removeEventListener("resize", size);
  }, [value]);
  const closeLabel = en ? "Close" : "Lukk";
  const settings = en ? "Image settings" : "Bildeinnstillinger";
  const imageLabel = en ? (outputs === "1" ? "image" : "images") : (outputs === "1" ? "bilde" : "bilder");
  const uploadLabel = en ? "Add images" : "Legg til bilder";
  const selected = "Astra · " + ratio + " · " + quality + " · " + outputs + " " + imageLabel;
  const improveLabel = en ? "Improve Prompt" : "Forbedre tekst";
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
    <div className="composer-field">
      <textarea id="home-brief" ref={editor} aria-label={prompts[0]} placeholder={prompts[0]} rows={2}
        maxLength={4000} value={value} onChange={e => edit(e.target.value)}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}/>
      {!focus && !value && <span key={hint} className="composer-hint" aria-hidden="true">{prompts[hint]}</span>}
    </div>
    <div className="home-brief-tools">
      <ComposerDialog id="composer-model" title={en ? "Model" : "Modell"} triggerLabel={en ? "Model · Astra" : "Modell · Astra"} closeLabel={closeLabel}
        triggerContent={<><span className="astra-star" aria-hidden="true">✦</span> Astra <i className="composer-chevron"/></>}>
        <form method="dialog"><button className="astra-option"><span aria-hidden="true">✦</span> Astra <span aria-hidden="true">✓</span></button></form>
      </ComposerDialog>
      <ComposerDialog id="composer-settings" title={settings} closeLabel={closeLabel}
        triggerLabel={settings + " · " + ratio + " · " + quality + " · " + outputs + " " + imageLabel}
        triggerContent={<>{ratio} · {quality} · {outputs}<i className="composer-chevron"/></>}>
        <Choices label={en ? "Aspect ratio" : "Sideforhold"} options={["Auto", "1:1", "4:5", "3:4", "16:9", "9:16"]} value={ratio} change={setRatio} ratios/>
        <Choices label={en ? "Quality" : "Kvalitet"} options={["HD", "2K", "4K"]} value={quality} change={setQuality}/>
        <Choices label={en ? "Outputs" : "Antall bilder"} options={["1", "2", "4"]} value={outputs} change={setOutputs}/>
      </ComposerDialog>
      <button className="composer-pill composer-upload" type="button" disabled={reading || images.length === 5} onClick={chooseImages} aria-label={uploadLabel} title={uploadLabel}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M8 14.5 15.8 6.7a2.7 2.7 0 0 1 3.8 3.8l-9.3 9.3a4.7 4.7 0 0 1-6.7-6.6l10-10"/></svg>
        {images.length > 0 && <span>{images.length}/5</span>}
      </button>
      <button className="composer-pill composer-improve" type="button" aria-label={improveLabel} aria-busy={busy}
        disabled={!improveEnabled || busy || value.trim().length < 3} onClick={improve}
        title={improveEnabled ? improveLabel : (en ? "Prana is currently unavailable" : "Prana er for tiden utilgjengelig")}>
        <Image alt="" width={19} height={19} src="/brand/prana.svg"/>
        <span className="improve-full">{busy ? (en ? "Improving…" : "Forbedrer …") : improveLabel}</span>
        <span className="improve-short" aria-hidden="true">{busy ? "…" : en ? "Improve" : "Forbedre"}</span>
      </button>
      <ComposerDialog action id="composer-review" title={briefTitle} closeLabel={closeLabel}
        disabled={reading || busy} beforeOpen={() => {
          if (value.trim() || images.length) return true;
          const field = editor.current;
          field?.focus();
          field?.setCustomValidity(en ? "Describe an idea or add an image to start your brief." : "Beskriv en idé eller legg til et bilde for å starte utkastet.");
          field?.reportValidity();
          field?.setCustomValidity("");
          return false;
        }}
        triggerContent={<>{en ? "Explore Possibilities" : "Utforsk muligheter"} <span aria-hidden="true">↗</span></>}>
        {value.trim() && <p className="review-prompt">{value.trim()}</p>}
        <p>{selected}</p>
        {images.length > 0 && <ul>{images.map((name, i) => <li key={i}>{name}</li>)}</ul>}
        <p>{status}</p><button type="button" className="review-download" onClick={downloadBrief}>{en ? "Download brief" : "Last ned utkast"}</button>
      </ComposerDialog>
    </div>
    {canUndo && <div className="composer-feedback" role="status">{en ? "Prana refined your prompt." : "Prana har forbedret teksten."} <button type="button" onClick={undo}>{en ? "Undo" : "Angre"}</button></div>}
    {message && <p className="composer-feedback" role="status">{message}</p>}
  </>;
}
