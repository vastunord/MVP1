"use client";

import { useState, type ReactNode } from "react";
import { findTool } from "@vastunord/contracts/tools";
import "./render-result-viewer.css";

export type RenderDisplayData = {
  renderId?: string;
  tool?: string;
  model?: string;
  ratio?: string;
  width?: number | null;
  height?: number | null;
  createdAt?: string;
  expiresAt?: string | null;
  brief?: string;
  refined?: string;
};

export type RenderDisplayItem = RenderDisplayData & {
  previewUrl: string;
  downloadUrl?: string;
  inputUrl?: string;
  reworkUrl?: string;
};

export function studioReworkUrl(en: boolean, id: string) {
  return (en ? "/en" : "/") + "?rework=" + encodeURIComponent(id) + "#home-composer";
}

const modelNames: Record<string, string> = {
  fast: "Prajñā Lite",
  medium: "Prajñā Medium",
  high: "Prajñā High",
  ultra: "Prajñā Ultra",
  auto: "Prajñā Auto",
};
function modelName(value: string | undefined) {
  if (!value) return undefined;
  return Object.values(modelNames).includes(value) ? value : modelNames[value];
}

function PrivateImage({ url, label, onUnavailable, en }: { url: string; label: string; onUnavailable?: () => void; en: boolean }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  return (
    <figure className="vn-result-image" data-state={state} aria-busy={state === "loading"}>
      {state !== "failed" && (
        /* eslint-disable-next-line @next/next/no-img-element -- the same-origin private image route enforces a scoped viewer grant and serves bounded bytes */
        <img src={url} alt={label} referrerPolicy="no-referrer" decoding="async" onLoad={() => setState("ready")} onError={() => {
          setState("failed");
          onUnavailable?.();
        }} />
      )}
      {state === "failed" && <figcaption role="status">{en ? "This image is unavailable." : "Dette bildet er utilgjengelig."}</figcaption>}
    </figure>
  );
}

function PromptDetails({ item, en }: { item: RenderDisplayItem; en: boolean }) {
  const [copied, setCopied] = useState<"ready" | "done" | "failed">("ready");
  const format = new Intl.DateTimeFormat(en ? "en-GB" : "nb-NO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Oslo",
  });
  const details = [
    [en ? "Render ID" : "Bilde-ID", item.renderId],
    [en ? "Model" : "Modell", modelName(item.model)],
    [en ? "Tool" : "Verktøy", item.tool ? findTool(item.tool)?.name : undefined],
    [en ? "Aspect ratio" : "Sideforhold", item.ratio],
    [en ? "Native dimensions" : "Opprinnelige mål", item.width && item.height ? item.width + " × " + item.height + " px" : undefined],
    [en ? "Created (Oslo)" : "Opprettet (Oslo)", item.createdAt ? format.format(new Date(item.createdAt)) : undefined],
    [en ? "Available until (Oslo)" : "Tilgjengelig til (Oslo)", item.expiresAt ? format.format(new Date(item.expiresAt)) : undefined],
  ].filter(([, value]) => value);
  return (
    <>
      {item.brief && <section className="vn-result-brief">
        <h2>{en ? "Your saved brief" : "Din lagrede beskrivelse"}</h2>
        <p>{item.brief}</p>
        <button className="vn-result-action" type="button" onClick={async () => {
          try {
            await navigator.clipboard.writeText(item.brief!);
            setCopied("done");
          } catch {
            setCopied("failed");
          }
        }}>{en ? "Copy brief" : "Kopier beskrivelse"}</button>
        {copied !== "ready" && <small role="status">{copied === "done"
          ? (en ? "Copied." : "Kopiert.")
          : (en ? "Select the text to copy it." : "Marker teksten for å kopiere den.")}</small>}
      </section>}
      {item.refined && <details className="vn-result-refined">
        <summary>{en ? "Refined rendering prompt" : "Bearbeidet tekst for generering"}</summary>
        <p>{item.refined}</p>
      </details>}
      {details.length > 0 && <dl className="vn-result-facts">{details.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}</dl>}
    </>
  );
}

export function ResultViewer({ item, en, compact = false, onDownload, picker }: {
  item: RenderDisplayItem;
  en: boolean;
  compact?: boolean;
  onDownload?: () => void;
  picker?: ReactNode;
}) {
  const [view, setView] = useState<{ image: string; mode: "input" | "compare" | "output" }>();
  const [expanded, setExpanded] = useState(false);
  const [failedInput, setFailedInput] = useState<string>();
  const selected = item.inputUrl && item.previewUrl === view?.image ? view.mode : "output";
  const mode = compact && !expanded ? "output" : selected;
  const actionLabel = en ? "Download image" : "Last ned bilde";
  const modes = [
    ["input", en ? "Input" : "Utgangspunkt"],
    ["compare", en ? "Compare" : "Sammenlign"],
    ["output", en ? "Output" : "Resultat"],
  ] as const;
  return (
    <div className={"vn-result-output" + (compact ? " vn-result-output--compact" : "") + (expanded ? " vn-result-output--expanded" : "")}>
      <div className="vn-result-media">
        {item.inputUrl && (!compact || expanded) &&
          <div className="vn-result-modes" role="group" aria-label={en ? "Choose image view" : "Velg bildevisning"}>
            {modes.map(([value, label]) => <button className="vn-result-action" key={value} type="button" aria-pressed={mode === value}
              onClick={() => { setView({ image: item.previewUrl, mode: value }); setFailedInput(undefined); }}>{label}</button>)}
          </div>}
        <div className="vn-result-stage" data-mode={mode}>
          {mode !== "output" && item.inputUrl && <div className="vn-result-compare-cell">
            <PrivateImage key={item.inputUrl} url={item.inputUrl} en={en} label={en ? "Original design input" : "Opprinnelig bilde"} onUnavailable={() => setFailedInput(item.inputUrl)} />
            {mode === "compare" && <span>{en ? "Input" : "Utgangspunkt"}</span>}
          </div>}
          {mode !== "input" && <div className="vn-result-compare-cell">
            <PrivateImage key={item.previewUrl} url={item.previewUrl} en={en} label={en ? "Watermarked VastuNord render" : "Vannmerket VastuNord-bilde"} />
            {mode === "compare" && <span>{en ? "Output" : "Resultat"}</span>}
          </div>}
        </div>
        {mode !== "output" && item.inputUrl && failedInput === item.inputUrl && <p role="status">{en ? "The original input is no longer available." : "Det opprinnelige bildet er ikke lenger tilgjengelig."}</p>}
      </div>
      <div className="vn-result-side">
        <div className="vn-result-actions">
          {item.downloadUrl && <a className="vn-result-action vn-result-primary" href={item.downloadUrl}>{actionLabel}</a>}
          {!item.downloadUrl && onDownload && <button className="vn-result-action vn-result-primary" type="button" onClick={onDownload}>{actionLabel}</button>}
          {item.reworkUrl && <a className="vn-result-action" href={item.reworkUrl}>{en ? "Rework in Studio" : "Bearbeid i Studio"}</a>}
          {compact && <button className="vn-result-action" type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? (en ? "Compact preview" : "Liten forhåndsvisning") : (en ? "Expand image" : "Vis stort bilde")}
          </button>}
        </div>
        {picker}
        {(!compact || expanded) && <PromptDetails key={item.previewUrl} item={item} en={en}/>}
      </div>
    </div>
  );
}
