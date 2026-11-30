"use client";
import Image from "next/image";
import type { BriefValues } from "@/lib/studio-render";
import { LocalPhotoAdjustments } from "./local-photo-adjustments";
import { PoolPlan, photoAppearance, skyWash } from "./designer-preview";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { SavedDownload, ResultWorkspaceLinks } from "./saved-result-actions";
import type { ToolDefinition } from "@vastunord/contracts/tools";
import { messages, type Locale } from "@/lib/i18n";
import { translated, type StudioSample } from "@/lib/workspace-catalog";
import { comparisonExamples, toolExample } from "@/lib/tool-example";
import { TransformationReveal } from "./transformation-reveal";
import { useImagePair } from "./use-image-pair";
import { canvasDescription, toolDescription } from "./tool-presentation";
import "./comparison-examples.css";

export function StudioCanvas({
  tool,
  locale,
  preview,
  sample,
  guides,
  output,
  outputMedia,
  savedResult,
  values,
  manual,
}: {
  tool: ToolDefinition;
  locale: Locale;
  preview: string;
  sample?: StudioSample;
  guides: boolean;
  values: BriefValues;
  manual: boolean;
  output?: string;
  outputMedia?: "image" | "video";
  savedResult?: { jobId: string; projectId: string; sourceId: string | null };
}) {
  const en = locale === "en",
    t = messages(locale);
  const [compare, setCompare] = useState(false);
  const resultBar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!output) return;
    resultBar.current?.focus({ preventScroll: true });
    resultBar.current?.scrollIntoView({block:"start", behavior:"instant"});
  }, [output]);
  const [position, setPosition] = useState(50);
  const [exampleSelection, setExampleSelection] = useState<{ context: string; id: string } | null>(null);
  const source =
    preview ||
    (sample
      ? sample.image.startsWith("/")
        ? sample.image
        : "/reference/" + sample.image
      : "/media/canvas/" + tool.id + ".webp");
  const examples = comparisonExamples(tool.id, en, sample?.id);
  const specificExample = toolExample(tool.id, en, sample?.id);
  const exampleContext = tool.id + ":" + (sample?.id ?? "");
  const example = examples.find((item) => exampleSelection?.context === exampleContext && item.id === exampleSelection.id) ?? examples[0];
  const canCompare = output
    ? Boolean(preview) && outputMedia !== "video"
    : !preview && Boolean(example);
  const comparing = compare && canCompare;
  const pair = useImagePair(preview, output);
  const separateImages = Boolean(comparing && output && pair.different);

  const devicePreview = preview.startsWith("blob:");
  const sourceAlt = devicePreview
    ? en ? "Selected photo on this device" : "Valgt bilde på denne enheten"
    : preview
    ? en
      ? "Selected private image"
      : "Valgt privatbilde"
    : sample
      ? translated(sample.sampleAlt, locale)
      : canvasDescription(tool.id, locale);
  return (
    <section className="studio-canvas" aria-label={t.canvas}>
      <div className="canvas-heading">
        <span className="studio-kicker">{t[tool.category]}</span>
        <h1 lang="en">{tool.name}</h1>
        <p>{toolDescription(tool.id, locale)}</p>
      </div>
      {output && <div ref={resultBar} tabIndex={-1} className="saved-canvas-actions" aria-label={en ? "Saved result" : "Lagret resultat"}>
        <div className="saved-hero-actions">
          <strong>{en ? "Saved to project" : "Lagret i prosjektet"}</strong>
          <SavedDownload href={output} english={en}/>
        </div>
        <div className="saved-links">
          {canCompare && <button type="button" aria-pressed={comparing} onClick={() => setCompare(!compare)}>
            {comparing ? (en ? "Single image" : "Enkeltbilde") : (en ? "Compare with source" : "Sammenlign med original")}
          </button>}
          {savedResult && <Link href={"/app/renders?" + new URLSearchParams({project:savedResult.projectId, render:savedResult.jobId})}>{en ? "Image details" : "Bildedetaljer"}</Link>}
        </div>
        {savedResult && <ResultWorkspaceLinks english={en} toolId={tool.id} projectId={savedResult.projectId} sourceId={savedResult.sourceId}/>}
      </div>}
      {manual ? (preview || sample ? <LocalPhotoAdjustments source={source} values={values} english={en}/> : <figure className="designer-local-preview">
        <figcaption>{en ? "Choose a source photo to preview manual adjustments." : "Velg et kildebilde for å forhåndsvise justeringene."}</figcaption>
        <button type="button" className="button" disabled>{en ? "Apply adjustments and download" : "Bruk justeringer og last ned"}</button>
      </figure>) : <figure className="canvas-figure">
        {comparing && !output && example ? <TransformationReveal key={example.id} pair={example} locale={locale}/> : <div
          className={
            "sample-stage " +
            (preview || output
              ? "private-stage"
              : sample
                ? "selected-stage"
                : "")
          }
          data-separate={separateImages}
          style={{ "--divider": position + "%" } as CSSProperties}
        >
          {output && outputMedia === "video" ? (
            <video
              controls
              playsInline
              preload="metadata"
              src={output}
              aria-label={en ? "Project walkthrough" : "Prosjektvandring"}
            />
          ) : (
            <Image
              style={output || comparing ? undefined : photoAppearance(tool.id, values)}
              src={output || source}
              onLoad={output ? ({currentTarget}) => pair.measureResult(currentTarget) : undefined}
              alt={
                output
                  ? en
                    ? "Private render result"
                    : "Privat renderresultat"
                  : sourceAlt
              }
              unoptimized
              fill
              priority
              sizes="(max-width:850px) 95vw, 65vw"
            />
          )}
          {tool.id === "sky-transformation" && values.preview && !comparing && !output && <div aria-hidden="true" style={{position:"absolute",inset:"0 0 48%",pointerEvents:"none",...skyWash(values)}}/>}
          {comparing && (
            <>
              <div className="sample-before">
                <Image
                  src={source}
                  onLoad={({currentTarget}) => pair.measureSource(currentTarget)}
                  alt={sourceAlt}
                  unoptimized
                  fill
                  sizes="(max-width:850px) 95vw, 65vw"
                />
              </div>
              {!separateImages && <><div className="sample-divider" aria-hidden="true">
                <span>↔</span>
              </div>
              <input
                className="sample-range"
                type="range"
                min="0"
                max="100"
                value={position}
                onChange={(e) => setPosition(e.currentTarget.valueAsNumber)}
                aria-label={
                  en ? "Before and after comparison" : "Sammenlign før og etter"
                }
              /></>}
            </>
          )}
          {!comparing &&
            !output &&
            tool.id === "perspective-correction" &&
            guides && <div className="sample-guides" aria-hidden="true" />}
        </div>}
        <figcaption className="sample-caption">
          {separateImages && <span>{en ? "Original first · result second" : "Original først · resultat deretter"}</span>}
          <span>
            {output
              ? en
                ? "Project render"
                : "Prosjektrender"
              : comparing
                ? en ? "Illustrative comparison" : "Illustrert sammenligning"
                : devicePreview
                  ? en ? "Local preview · upload to save" : "Lokal forhåndsvisning · last opp for å lagre"
                : preview
                  ? en
                    ? "Private project photo"
                    : "Privat prosjektbilde"
                  : sample
                    ? translated(sample.name, locale)
                    : en
                      ? "Studio reference"
                      : "Studioreferanse"}
          </span>
          {sample &&
            !comparing &&
            !output &&
            (en ? "Selected source photo" : "Valgt kildebilde")}
          {canCompare && !output && (
            <button
              type="button"
              className="compare-toggle"
              aria-pressed={comparing}
              onClick={() => setCompare(!comparing)}
            >
              {comparing
                ? en
                  ? "Single image"
                  : "Enkeltbilde"
                : output
                  ? en
                    ? "Compare with source"
                    : "Sammenlign med original"
                  : !specificExample ? (en ? "Browse example collection" : "Se eksempelsamlingen") : en
                    ? "Compare example"
                    : "Sammenlign eksempel"}
            </button>
          )}
        </figcaption>
      </figure>}
      {!manual && comparing && !output && !preview && example && (
        <section className="comparison-examples" aria-label={en ? "Before and after examples" : "Før- og ettereksempler"}>
          <div className="comparison-example-heading">
            <div>
              <h2>{example.title}</h2>
              <p>{en ? "Explore the reference collection. Choosing an example does not change your project photo or use credits." : "Utforsk eksempelsamlingen. Et eksempel endrer ikke prosjektbildet ditt og bruker ingen kreditter."}</p>
            </div>
            <span>{examples.findIndex((item) => item.id === example.id) + 1} / {examples.length}</span>
          </div>
          <details>
            <summary>{en ? `Choose from all ${examples.length} examples` : `Velg blant alle ${examples.length} eksempler`}</summary>
            <div className="comparison-example-grid">
              {examples.map((item) => (
                <button key={item.id} type="button" aria-pressed={example.id === item.id}
                  onClick={() => setExampleSelection({ context: exampleContext, id: item.id })}>
                  <span className="comparison-example-thumbnails" aria-hidden="true">
                    {(["before", "after"] as const).map((side) => <span key={side}>
                      <Image src={item[side]} alt="" fill unoptimized loading="lazy" sizes="100px" />
                      <small>{side === "before" ? en ? "Before" : "Før" : en ? "After" : "Etter"}</small>
                    </span>)}
                  </span>
                  <span>{item.title}</span>
                </button>
              ))}
            </div>
          </details>
        </section>
      )}
      {tool.id === "pool-redesign" && <PoolPlan values={values} english={en}/>}
      {tool.id === "sky-transformation" && <figure><div aria-hidden="true" style={{height:70,...skyWash(values)}}/><figcaption>{en?"Sky preview":"Forhåndsvisning av himmelen"} · {[values.time, values.weather, String(values.clouds)+"%", String(values.saturation)+"%"].join(" · ")}</figcaption></figure>}
      {["lighting-reimagination","seasonal-transformation","sky-transformation","perspective-correction"].includes(tool.id) && !output && !comparing && <p className="inspector-help">{en?"Local appearance preview. Your source image is preserved.":"Lokal forhåndsvisning. Originalbildet beholdes."}</p>}
    </section>
  );
}
