"use client";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  visibleControls,
  type ToolDefinition,
  type Control,
} from "@vastunord/contracts/tools";
import { messages, type Locale } from "@/lib/i18n";
import {
  studioSampleHref,
  translated,
  type StudioSample,
} from "@/lib/workspace-catalog";
import { Button } from "./ui";
import { PrivateUpload, RoomReferences, type SourceUploadState } from "./private-upload";
import { RoomSettings, roomLabel } from "./room-settings";
import { PhotoPlacement, hasPlacement } from "./photo-placement";
import "./photo-placement.css";
import { StudioCanvas } from "./studio-canvas";
import { StudioChoices } from "./studio-choices";
import { DesignerCards, ClutterChoices } from "./designer-interior-controls";
import { HardscapeSurfaces } from "./hardscape-surfaces";
import { StudioPrompt } from "./studio-prompt";
import { StudioRenderAction } from "./studio-render-action";
import { GuestSource } from "./guest-source";
import { mayaDraftKey, readMayaDraft, type MayaDraft } from "@/lib/maya-drafts";
import {
  prajnaProfiles,
  activePrajnaProfile,
  supportedWorkflows,
  unsupportedStudioOption,
  type StudioWorkflow,
  type StudioResult,
  type RenderEngine,
  type RenderSelection,
} from "@/lib/studio-render";
import "./studio-tools.css";
import "./studio-compact.css";
const subscribeHydration = () => () => {};
const hydrated = () => true;
const serverSnapshot = () => false;

function Field({
  control,
  value,
  onChange,
  locale,
  toolId,
  season,
  sourceImage,
}: {
  control: Control;
  value: string | number | boolean | undefined;
  onChange: (value: string | number | boolean) => void;
  locale: Locale;
  toolId: string;
  season?: string;
  sourceImage?: string;
}) {
  const id = "option-" + control.id;
  const text = (label: string) => roomLabel(label, locale);
  if (control.id === "decor" || control.id === "angle" || (control.id === "season" && toolId === "seasonal-transformation") || (control.id === "mode" && toolId === "pool-redesign") || control.id === "buyer" || (control.id === "season" && toolId === "seasonal-styling") ||
      (control.id === "style" && ["outdoor-visualization", "hardscape-design", "garden-design"].includes(toolId)))
    return <DesignerCards outdoorSeason={toolId === "seasonal-transformation"} control={control} value={String(value ?? "")} locale={locale} onChange={onChange} />;
  if (["preview", "guides"].includes(control.id))
    return (
      <div className="field">
        <label htmlFor={id}>
          <input id={id} type="checkbox" role="switch" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          {text(control.label)}
        </label>
        <span className="small">{locale === "en" ? "On-screen preview only." : "Bare forhåndsvisning på skjermen."}</span>
      </div>
    );
  if (control.kind === "action")
    return <Button disabled>{control.label}</Button>;
  if (control.kind === "toggle" && typeof value === "boolean")
    return (
      <label className="check" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={value}
          onChange={(e) => onChange(e.target.checked)}
        />
        {text(control.label)}
      </label>
    );
  if (control.kind === "range")
    return (
      <div className="field">
        <label htmlFor={id}>
          {text(control.label)}{" "}
          <output htmlFor={id}>
            {value}
            {control.unit}
          </output>
        </label>
        <input
          id={id}
          disabled={control.min === undefined || control.max === undefined}
          type={control.min === undefined ? "number" : "range"}
          min={control.min}
          max={control.max}
          step={control.step}
          value={typeof value === "number" ? value : ""}
          onChange={(e) => {
            if (e.target.value !== "") onChange(Number(e.target.value));
          }}
        />
        {control.min === undefined && (
          <span className="small">
            {locale === "en" ? "This adjustment is not available yet." : "Denne justeringen er ikke tilgjengelig ennå."}
          </span>
        )}
      </div>
    );
  const options =
    control.kind === "toggle" ? ["On", "Off"] : (control.options ?? []);
  return (
    <StudioChoices
      sourceImage={sourceImage}
      label={text(control.label)}
      value={String(
        typeof value === "boolean" ? (value ? "On" : "Off") : (value ?? ""),
      )}
      kind={
        [
          "room",
          "style",
          "time",
          "lighting",
          "medium",
          "camera",
          "viewpoint",
          "palette",
        ].includes(control.id)
          ? control.id
          : "compact"
      }
      choices={options.map((v) => ({
        value: v,
        label: (v === "Season’s own" ? locale === "en" ? (season || "Spring") + "’s own" : "Sesongens egen" : text(v)) + ((control.id === "upscale" && v !== "Original size" || toolId !== "resolution-enhancement" && unsupportedStudioOption(toolId, control.id, v)) ? (locale === "en" ? " (unavailable)" : " (utilgjengelig)") : ""),
        disabled: control.id === "upscale" ? v !== "Original size" : toolId !== "resolution-enhancement" && unsupportedStudioOption(toolId, control.id, v),
      }))}
      onChange={(v) => onChange(control.kind === "toggle" ? v === "On" : v)}
    />
  );
}
export function Editor({
  tool,
  locale,
  uploadsEnabled,
  renderEnabled,
  submissionEnabled,
  fundingSource,
  loginUrl,
  guest = false,
  availableUnits,
  submissionGate,
  improveEnabled,
  sample,
  userId,
}: {
  tool: ToolDefinition;
  locale: Locale;
  uploadsEnabled: boolean;
  renderEnabled: boolean;
  submissionEnabled: boolean;
  fundingSource?: import("@/lib/studio-render").StudioFundingSource;
  loginUrl?: string;
  guest?: boolean;
  availableUnits?: number;
  submissionGate?: import("@/lib/studio-render").SubmissionGate;
  improveEnabled: boolean;
  sample?: StudioSample;
  userId?: string;
}) {
  const t = messages(locale);
  const [values, setValues] = useState<
    Record<string, string | number | boolean>
  >(() =>
    Object.fromEntries(
      tool.controls
        .filter((c) => c.defaultValue !== undefined)
        .map((c) => [c.id, c.defaultValue!]),
    ),
  );
  const [prompt, setPrompt] = useState("");
  const [country,setCountry]=useState("");
  const [avoid, setAvoid] = useState("");
  const [engine, setEngine] = useState<RenderEngine>("fast");
  const [selection, setSelection] = useState<RenderSelection>({
    projectId: "",
    sourceAssetId: "",
    referenceIds: [],
  });
  const [result, setResult] = useState<StudioResult | null>(null);
  const [workflow, setWorkflow] = useState<StudioWorkflow>("design");
  const [preview, setPreview] = useState("");
  const uploadFormId = useId();
  const [uploadState, setUploadState] = useState<SourceUploadState>("idle");
  const [draftNotice, setDraftNotice] = useState(false);
  const [draftRecovered, setDraftRecovered] = useState(false);
  const workbench = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = workbench.current;
    if (!panel) return;
    // The signed-in account bar, translated navigation and restored-draft notice
    // change how much of the first screen remains for the editor.
    function measure() {
      const top = panel!.getBoundingClientRect().top + window.scrollY;
      panel!.style.setProperty("--studio-top", Math.ceil(Math.max(0, top)) + "px");
    }
    const observer = new ResizeObserver(measure);
    for (const el of document.querySelectorAll(".vg-header,.vn-workspace-bar,.ac-nav,.editor-topbar")) observer.observe(el);
    measure();
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [draftNotice, draftRecovered]);
  const interactive = useSyncExternalStore(subscribeHydration, hydrated, serverSnapshot);
  const english = locale === "en";
  const draftKey = userId ? mayaDraftKey(userId, selection.projectId, tool.id) : "";
  const activeDraft = useRef("");
  const latestDraft = useRef<MayaDraft | null>(null);
  const previousDraft = useRef<{ key: string; value: MayaDraft } | null>(null);
  useEffect(() => {
    latestDraft.current = { version: 1, values, prompt, avoid, engine, workflow };
  }, [values, prompt, avoid, engine, workflow]);
  useEffect(() => {
    if (!draftKey) return;
    let active = true;
    activeDraft.current = "";
    queueMicrotask(() => {
      if (!active) return;
      let draft: MayaDraft | null = null;
      try {
        const raw = sessionStorage.getItem(draftKey);
        if (raw) {
          draft = readMayaDraft(raw, tool);
          if (!draft) { sessionStorage.removeItem(draftKey); setDraftNotice(true); }
        }
      } catch { /* Draft storage is optional. */ }
      if (!draft && userId && selection.projectId && previousDraft.current?.key === mayaDraftKey(userId, "", tool.id)) draft = previousDraft.current.value;
      if (draft) {
        setValues(draft.values); setPrompt(draft.prompt); setAvoid(draft.avoid);
        setEngine(draft.engine); setWorkflow(draft.workflow); setDraftRecovered(true);
      } else {
        setValues(Object.fromEntries(tool.controls.filter((c) => c.defaultValue !== undefined).map((c) => [c.id, c.defaultValue!])));
        setPrompt(""); setAvoid(""); setEngine("fast"); setWorkflow("design"); setDraftRecovered(false);
      }
      activeDraft.current = draftKey;
    });
    return () => {
      active = false;
      if (activeDraft.current === draftKey && latestDraft.current) {
        previousDraft.current = { key: draftKey, value: latestDraft.current };
        try { sessionStorage.setItem(draftKey, JSON.stringify(latestDraft.current)); } catch { /* Optional storage. */ }
      }
      activeDraft.current = "";
    };
  }, [draftKey, tool, userId, selection.projectId]);
  useEffect(() => {
    if (!draftKey || activeDraft.current !== draftKey) return;
    const timer = setTimeout(() => {
      if (activeDraft.current === draftKey && latestDraft.current) {
        try { sessionStorage.setItem(draftKey, JSON.stringify(latestDraft.current)); } catch { /* Optional storage. */ }
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [draftKey, values, prompt, avoid, engine, workflow]);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        if (!userId && sessionStorage.getItem("vn-unsaved-editor-settings") === "yes") {
          sessionStorage.removeItem("vn-unsaved-editor-settings");
          setDraftNotice(true);
        }
      } catch { /* Optional notice only. */ }
    });
    return () => { active = false; };
  }, [userId]);
  const room = tool.id === "room-reimagination";
  const enhance = tool.id === "resolution-enhancement";
  const video = workflow === "video";
  const imageOnly = enhance || video;
  const manual = enhance && workflow === "design" && values.mode === "Manual controls";
  const placementSource = preview || (sample ? (sample.image.startsWith("/") ? sample.image : "/reference/" + sample.image) : "");
  const placementKey = draftKey && selection.sourceAssetId && placementSource === `/api/assets/${encodeURIComponent(selection.sourceAssetId)}/download` ? draftKey + ":positions:" + selection.sourceAssetId : undefined;
  const configured = visibleControls(tool, values);
  const planningSource = placementSource;
  const unavailable = configured.filter(
    (control) => control.kind === "unknown" && !(tool.id === "object-placement" && control.id === "pins"),
  );
  const changedSettings = configured.filter((control) => {
    const value = values[control.id];
    if (value === undefined || value === control.defaultValue) return false;
    if (tool.id === "garden-design" && values.tidy && ["style", "scope"].includes(control.id)) return false;
    return ["select", "range", "integer", "toggle"].includes(control.kind);
  });

  const settings = room && (
    <RoomSettings
      sourceImage={planningSource || undefined}
      tool={tool}
      values={values}
      locale={locale}
      update={(next) => setValues((previous) => ({ ...previous, ...next }))}
    />
  );
  return (
    <div className="studio-editor" inert={!interactive} onInputCapture={(event) => {
      if (!userId && event.target instanceof Element && event.target.closest(".studio-prompt, .room-settings, .avoid-detail, .inspector-group .studio-choices")) {
        try { sessionStorage.setItem("vn-unsaved-editor-settings", "yes"); } catch { /* Optional notice only. */ }
      }
    }}>
      {draftNotice && <p role="status" className="inspector-help">{english ? "Your previous unsaved description and settings were not retained. Please review and enter them again." : "Den forrige ulagrede beskrivelsen og innstillingene ble ikke beholdt. Kontroller og legg dem inn på nytt."}</p>}
      {draftRecovered && <p role="status" className="inspector-help">{english ? "Your settings were restored for this account, project and tool. Select your image again if needed." : "Valgene er gjenopprettet for denne kontoen, prosjektet og verktøyet. Velg bildet på nytt ved behov."}</p>}
      <div className="editor-topbar">
        <Link href="/app/"><span aria-hidden="true">← </span>{english ? "All workflows" : "Alle arbeidsflyter"}</Link>
        <button type="button" className="room-reset editor-reset" aria-describedby="editor-reset-help" onClick={() => setValues(Object.fromEntries(tool.controls.filter((c) => c.defaultValue !== undefined).map((c) => [c.id, c.defaultValue!])))}>{english ? "Reset tool defaults" : "Tilbakestill verktøyvalg"}</button>
      </div>
      <div className="studio-workbench" ref={workbench}>
        <div className="inspector">
          {room && (
            <nav
              className="room-section-links"
              aria-label={english ? "Room controls" : "Romvalg"}
            >
              <a href="#source-image">{english ? "Photo" : "Bilde"}</a>
              <a href="#desired-result">{english ? "Desired result" : "Ønsket resultat"}</a>
              <a href="#review-render">{english ? "Review" : "Se over"}</a>
            </nav>
          )}
          <div
            className="inspector-scroll"
            role="region"
            tabIndex={0}
            aria-label={t.controls}
          >

            <details
              className="inspector-group room-drawer"
              id="source-image"
              open
            >
              <summary>{english ? "Source image" : "Kildebilde"}</summary>
              <div>
                {sample && !preview && (
                  <div className="selected-study">
                    <strong>{translated(sample.name, locale)}</strong>
                    <span>
                      {english ? "Studio sample" : "Eksempel i Studio"}
                    </span>
                    <details>
                      <summary>
                        {english
                          ? "Workflow"
                          : "Arbeidsflyt"}
                      </summary>
                      {(
                        [
                          [
                            "room-reimagination",
                            "Gi rommet ny form",
                            "Reimagine the room",
                          ],
                          [
                            "material-refinement",
                            "Utforsk materialer",
                            "Explore materials",
                          ],
                          [
                            "lighting-reimagination",
                            "Endre lyset",
                            "Change the lighting",
                          ],
                        ] as const
                      )
                        .filter(([id]) => id !== tool.id)
                        .map(([id, nb, en]) => (
                          <Link key={id} href={studioSampleHref(sample, id)}>
                            {english ? en : nb} <span aria-hidden="true">↗</span>
                          </Link>
                        ))}
                    </details>
                  </div>
                )}
                <div className={uploadsEnabled ? "" : "source-unavailable"}>
                  {guest ? <><GuestSource en={english} ready={submissionEnabled} selection={selection} allowReferences={Boolean(tool.reference) && workflow==="style"} select={setSelection} preview={url=>{setPreview(url);setResult(null);}}/>
                    {loginUrl && <Link href={loginUrl}>{english?"Sign in to use saved images":"Logg inn for å bruke lagrede bilder"}</Link>}</> : loginUrl ? <Link className="button" href={loginUrl}>{english ? "Sign in to upload your photo" : "Logg inn for å laste opp bildet ditt"}</Link> : !uploadsEnabled && (
                    <>
                      <span className="upload-glyph" aria-hidden="true">
                        ↑
                      </span>
                      <strong>{t.upload}</strong>
                    </>
                  )}
                  {!loginUrl && !guest && <PrivateUpload
                    locale={locale}
                    enabled={uploadsEnabled}
                    onPreview={(url) => {
                      setPreview(url);
                      setResult(null);
                    }}
                    onSelection={setSelection}
                    uploadFormId={uploadFormId}
                    onUploadState={setUploadState}
                    draftUserId={userId}
                    draftToolId={tool.id}
                    withRoomReferences={
                      Boolean(tool.reference) &&
                      !["video", "concept"].includes(workflow)
                    }
                  />}
                </div>
                {!loginUrl && tool.reference &&
                  !uploadsEnabled &&
                  !["video", "concept"].includes(workflow) && (
                    <RoomReferences
                      assets={[]}
                      enabled={false}
                      locale={locale}
                    />
                  )}
              </div>
            </details>
            {!imageOnly && (
              <section className="inspector-group" id="desired-result">
                <h2>{english ? "Desired result" : "Ønsket resultat"}</h2>
                <StudioPrompt
                  value={prompt}
                  change={setPrompt}
                  label={t.prompt}
                  help={
                    room && !english ? "Beskriv rommet du ønsker" : tool.prompt
                  }
                  locale={locale}
                  enabled={improveEnabled && tool.improve}
                  showImprove={tool.improve}
                  limit={tool.briefLimit ?? 4000}
                />
                {((tool.briefLimit && prompt.length > tool.briefLimit) || (tool.avoidLimit && avoid.length > tool.avoidLimit)) && <p role="status">{english ? "Your earlier text is preserved. Shorten it to the current limit before generating." : "Den tidligere teksten er beholdt. Forkort den til gjeldende grense før generering."}</p>}
                <details className="avoid-detail studio-location"><summary>{english?"Local materials and climate":"Lokale materialer og klima"}</summary>
                  <label>{english?"Country or region":"Land eller region"}<input value={country} maxLength={70} onChange={e=>setCountry(e.target.value)}/></label>
                  <button type="button" disabled={!country.trim() || (prompt.length+country.trim().length+110)>(tool.briefLimit??4000)}
                    onClick={()=>{setPrompt(p=>[p,english?"Use materials and construction details suitable for the climate and local availability in "+country.trim()+".":"Bruk materialer og byggedetaljer tilpasset klima og lokal tilgjengelighet i "+country.trim()+"."].filter(Boolean).join("\n"));setCountry("");}}>
                    {english?"Add to description":"Legg til i beskrivelsen"}</button>
                  <small>{english?"Confirm construction feasibility locally.":"Få byggbarheten vurdert lokalt."}</small>
                </details>
                {tool.improve && (
                  <details className="avoid-detail">
                    <summary>{english ? "Writing tips" : "Skrivetips"}</summary>
                    <p className="inspector-help">
                      {english
                        ? "Name the part of the scene to change. Describe the materials and the light. Specify any features that should stay as they are."
                        : "Angi hvilken del av motivet du vil endre. Beskriv materialene og lyset. Ta med detaljer som skal beholdes."}
                    </p>
                  </details>
                )}
                <details className="avoid-detail">
                  <summary>{t.avoid}</summary>
                  <textarea
                    aria-label={t.avoid}
                    rows={2}
                    maxLength={tool.avoidLimit ?? 1000}
                    value={avoid}
                    onChange={(e) => setAvoid(e.target.value)}
                  />
                </details>
              </section>
            )}
            {room && !video && workflow !== "upscale" && settings}
            <section className="inspector-group studio-engine">
              <h2>
                Model{activePrajnaProfile(tool.id, engine, workflow) && " · Prajñā Lite v1.0"}
              </h2>
              <div>
                {supportedWorkflows(tool.id, Boolean(tool.reference)).length > 1 && <label className="profile-operation">
                  <input type="checkbox" checked={workflow === (enhance ? "upscale" : "style")}
                    onChange={e => { setWorkflow(e.target.checked ? (enhance ? "upscale" : "style") : "design"); setResult(null); }}/>
                  {enhance ? english ? "Upscale the source" : "Oppskaler kildebildet" : english ? "Guide the design with a reference" : "Bruk en stilreferanse"}
                </label>}
                <StudioChoices
                  label="Model"
                  value={activePrajnaProfile(tool.id, engine, workflow) ?? ""}
                  choices={prajnaProfiles.map(profile => ({
                    value: profile.id,
                    label: profile.label + (profile.id === activePrajnaProfile(tool.id, "fast", workflow) ? "" : english ? " · Unavailable" : " · Utilgjengelig"),
                    disabled: profile.id !== activePrajnaProfile(tool.id, "fast", workflow),
                  }))}
                  onChange={() => setEngine("fast")}
                />
                {video && (
                  <p className="inspector-help">
                    {english
                      ? "A slow camera move into one still image."
                      : "En rolig kamerabevegelse innover i ett stillbilde."}
                  </p>
                )}
                {workflow === "concept" && (
                  <p className="inspector-help">
                    {english
                      ? "Choose the destination project and describe your scene. The render uses text only."
                      : "Velg målprosjekt og beskriv motivet. Rendringen bruker bare tekst."}
                  </p>
                )}
                {workflow === "upscale" && (
                  <p className="inspector-help">
                    {english
                      ? "Output dimensions depend on the source and provider."
                      : "Resultatets størrelse avhenger av kilden og leverandøren."}
                  </p>
                )}
              </div>
            </section>
            {!video && !imageOnly && <p className="inspector-help">{english ? "Design choices are included as instructions to the image provider; exact changes are not guaranteed." : "Designvalgene sendes som instrukser til bildeleverandøren. Eksakte endringer kan ikke garanteres."}</p>}
            {!room && !video &&
              workflow !== "upscale" &&
              (
                <details className="inspector-group room-drawer" open>
                  <summary>{t.controls}{changedSettings.length > 0 && ` (${changedSettings.length})`}</summary>
                  <div>
                    {changedSettings.length > 0 && (
                      <p className="inspector-help">
                        {changedSettings.map((control) => {
                          const value = values[control.id];
                          const label = typeof value === "boolean" ? (value ? "On" : "Off") : String(value);
                          return `${roomLabel(control.label, locale)}: ${roomLabel(label, locale)}${control.unit ?? ""}`;
                        }).join(" · ")}
                      </p>
                    )}
                    {configured
                      .filter((control) => control.kind !== "unknown" && !(tool.id === "garden-design" && control.id.startsWith("tidy-") && control.id !== "tidy-0") && !(hasPlacement(tool.id) && control.kind === "action") && !(tool.id === "visual-cleanup" && control.id.startsWith("remove-") && control.id !== "remove-0"))
                      .map((c) => tool.id === "hardscape-design" && c.id === "surfaces" ? (
                        <HardscapeSurfaces key={[userId, selection.projectId, selection.sourceAssetId, planningSource].join(":")} source={planningSource} english={english} />
                      ) : tool.id === "garden-design" && c.id === "tidy-0" ? (
                        <ClutterChoices garden key="garden-tasks" controls={configured.filter(field => field.id.startsWith("tidy-"))} values={values} locale={locale} onChange={(id,checked)=>setValues(old=>({...old,[id]:checked}))}/>
                      ) : tool.id === "visual-cleanup" && c.id === "remove-0" ? (
                        <ClutterChoices key="clutter" controls={configured.filter((field) => field.id.startsWith("remove-"))} values={values} locale={locale} onChange={(id, checked) => setValues((old) => ({ ...old, [id]: checked }))} />
                      ) : (
                        <fieldset
                          key={c.id}
                          disabled={
                            tool.id === "garden-design" &&
                            values.tidy === true &&
                            ["style", "scope"].includes(c.id)
                          }
                        >
                          <Field
                            sourceImage={planningSource || undefined}
                            control={c}
                            toolId={tool.id}
                            season={String(values.season || "Spring")}
                            value={values[c.id]}
                            locale={locale}
                            onChange={(v) => {
                              if (tool.id === "resolution-enhancement" && c.id === "mode") setResult(null);
                              setValues((previous) => {
                              const next = { ...previous, [c.id]: v };
                              // A mode switch can remove a previously offered selection.
                              const visible = visibleControls(tool, next);
                              for (const base of tool.controls) {
                                const field = visible.find((option) => option.id === base.id) ?? base;
                                if (field.kind === "select" && next[field.id] !== undefined && !field.options?.includes(String(next[field.id]))) {
                                  if (field.defaultValue === undefined) delete next[field.id];
                                  else next[field.id] = field.defaultValue;
                                }
                              }
                              return next;
                              });
                            }}
                          />
                        </fieldset>
                      ))}
                    {hasPlacement(tool.id) && <PhotoPlacement key={[tool.id, selection.projectId, placementSource, placementKey].join("|")} toolId={tool.id} source={placementSource} projectId={selection.projectId} sourceId={selection.sourceAssetId} storageKey={placementKey} english={english} />}
                    {manual && <button type="button" onClick={() => setValues(previous => ({...previous, ...Object.fromEntries(tool.controls.filter(c => c.when?.values.includes("Manual controls") && c.defaultValue !== undefined).map(c => [c.id, c.defaultValue!]))}))}>{english ? "Reset adjustments" : "Tilbakestill justeringer"}</button>}
                    {unavailable.length > 0 && (
                      <details className="avoid-detail">
                        <summary>
                          {english
                            ? "Unavailable settings"
                            : "Utilgjengelige innstillinger"}{" "}
                          ({unavailable.length})
                        </summary>
                        <ul>
                          {unavailable.map((control) => (
                            <li key={control.id}>
                              {roomLabel(control.label, locale)}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>
                </details>
              )}
            <p className="inspector-help" id="editor-reset-help">{english ? "Your description and image are kept." : "Beskrivelsen og bildet beholdes."}</p>
          </div>
          {!manual && <StudioRenderAction
            key={selection.projectId}
            tool={tool}
            locale={locale}
            enabled={renderEnabled && uploadsEnabled}
            submissionEnabled={submissionEnabled && tool.id !== "object-placement"}
            workflow={workflow}
            selection={selection}
            hasDevicePreview={preview.startsWith("blob:")}
            uploadFormId={uploadFormId}
            uploadState={uploadState}
            onResult={setResult}
            fundingSource={fundingSource}
            availableUnits={availableUnits}
            submissionGate={submissionGate}
            loginUrl={guest?undefined:loginUrl}
            guest={guest}
            onUsePhotoOnly={() => {setWorkflow("design"); setResult(null);}}
            values={workflow === "upscale" ? {} : enhance ? Object.fromEntries(Object.entries(values).filter(([id]) => configured.some(c => c.id === id))) : values}
            engine={engine}
            prompt={imageOnly ? "" : prompt}
            avoid={imageOnly ? "" : avoid}
          />}
        </div>
        <StudioCanvas
          tool={tool}
          locale={locale}
          preview={
            result
              ? result.source
                ? guest ? "/api/guest/studio?action=asset&id="+encodeURIComponent(result.source) : "/api/assets/" +
                  encodeURIComponent(result.source) +
                  "/download"
                : ""
              : preview
          }
          output={
            result
              ? guest ? "/api/guest/studio?action=asset&id="+encodeURIComponent(result.output) : "/api/assets/" + encodeURIComponent(result.output) + "/download"
              : undefined
          }
          outputMedia={result?.media}
          savedResult={result && !guest && selection.projectId ? {
            jobId: result.jobId, projectId: selection.projectId, sourceId: result.source,
          } : undefined}
          sample={preview ? undefined : sample}
          values={values}
          manual={manual}
          guides={values.guides === true}
        />
      </div>
    </div>
  );
}
