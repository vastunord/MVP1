"use client";
import { activePrajnaProfile } from "@/lib/studio-render";
import { AssetSharingConsent } from "./asset-sharing-consent";
import { roomLabel } from "./room-settings";
import { useEffect, useRef, useState } from "react";
import { primaryAction, type ToolDefinition } from "@vastunord/contracts/tools";
import type {
  BriefValues,
  RenderEngine,
  RenderSelection,
  RenderStatus,
  StudioResult,
  StudioWorkflow,
} from "@/lib/studio-render";
import type { Locale } from "@/lib/i18n";
import type { SourceUploadState } from "./private-upload";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { RenderUsageNote } from "./render-usage-note";
import { SessionDelivery } from "./guest-source";
import { hasRenderWatermark } from "@/lib/render-output-policy";

const jobIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function recoveryKey(projectId: string, toolId: string) {
  return `vn-render-recovery:${projectId}:${toolId}`;
}
function rememberJob(projectId: string, toolId: string, row: RenderStatus) {
  try {
    const key = recoveryKey(projectId, toolId);
    if ((row.state === "RUNNING" || row.state === "QUEUED") && !row.waitingForSubmission && jobIdPattern.test(row.id))
      sessionStorage.setItem(key, row.id);
    else if (sessionStorage.getItem(key) === row.id) sessionStorage.removeItem(key);
  } catch { /* Recovery is optional if browser storage is unavailable. */ }
}
type Props = {
  tool: ToolDefinition;
  values: BriefValues;
  engine: RenderEngine;
  prompt: string;
  avoid: string;
  locale: Locale;
  enabled: boolean;
  submissionEnabled: boolean;
  workflow: StudioWorkflow;
  selection: RenderSelection;
  hasDevicePreview?: boolean;
  uploadFormId?: string;
  uploadState?: SourceUploadState;
  onResult: (asset: StudioResult | null) => void;
  fundingSource?: import("@/lib/studio-render").StudioFundingSource;
  availableUnits?: number;
  submissionGate?: import("@/lib/studio-render").SubmissionGate;
  loginUrl?: string;
  guest?:boolean;
  onUsePhotoOnly?: () => void;
};
function renderResult(row: RenderStatus): StudioResult | null {
  return row.outputAssetId
    ? { jobId: row.id, source: row.sourceAssetId, output: row.outputAssetId, media: row.media }
    : null;
}
export function StudioRenderAction({
  tool,
  values,
  engine,
  prompt,
  avoid,
  locale,
  enabled,
  submissionEnabled,
  selection,
  hasDevicePreview = false,
  uploadFormId,
  uploadState = "idle",
  onResult,
  fundingSource,
  availableUnits,
  submissionGate,
  loginUrl,
  guest=false,
  onUsePhotoOnly,
  workflow,
}: Props) {
  const en = locale === "en";
  const endpoint=guest?"/api/guest/studio":"/api/studio/renders";
  const router = useRouter();
  const [consent, setConsent] = useState(false);
  const [job, setJob] = useState<RenderStatus | null>(null);
  const [history, setHistory] = useState<RenderStatus[]>([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const requestKey = useRef({ id: "", body: "" });
  const submitting = useRef(false);
  const recoveryAbort = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [resync, setResync] = useState(0);
  const projectId = selection.projectId;
  const needsLocation = [
    "object-placement",
    "visual-cleanup",
    "perspective-correction",
  ].includes(tool.id);
  const unsupportedMode =
    (tool.id === "visual-cleanup" && values.mode === "Brush & delete") ||
    (tool.id === "resolution-enhancement" &&
      ((workflow !== "upscale" && values.mode === "Manual controls") || !!prompt || !!avoid));
  const profile = activePrajnaProfile(tool.id, engine, workflow);
  const canSubmit = enabled && submissionEnabled && Boolean(profile);
  const ready =
    canSubmit &&
    consent &&
    projectId &&
    (workflow === "concept"
      ? Boolean(prompt.trim())
      : Boolean(selection.sourceAssetId)) &&
    (workflow !== "style" || selection.referenceIds.length > 0) &&
    (!needsLocation || prompt.trim()) &&
    !unsupportedMode;
  useEffect(() => {
    if (!enabled || !projectId) return;
    let id: string | null = null;
    try { id = sessionStorage.getItem(recoveryKey(projectId, tool.id)); } catch { return; }
    if (!id || !jobIdPattern.test(id)) return;
    const abort = new AbortController();
    recoveryAbort.current = abort;
    async function recover() {
      try {
        const response = await fetch(endpoint + "?" + new URLSearchParams({ projectId, toolId: tool.id, id: id! }), { signal: abort.signal });
        if (!response.ok) return;
        const rows: unknown = await response.json();
        if (abort.signal.aborted || !Array.isArray(rows)) return;
        const row = rows.find((item: RenderStatus) => item.id === id && item.toolId === tool.id) as RenderStatus | undefined;
        if (!row) {
          try { if (sessionStorage.getItem(recoveryKey(projectId, tool.id)) === id) sessionStorage.removeItem(recoveryKey(projectId, tool.id)); } catch { /* Optional storage. */ }
          return;
        }
        // History is authenticated and scoped to this project; never submit here.
        rememberJob(projectId, tool.id, row);
        setJob(row);
        onResult(renderResult(row));
      } catch { /* Leave the pointer for a later retry; history remains available. */ }
    }
    void recover();
    return () => { abort.abort(); if (recoveryAbort.current === abort) recoveryAbort.current = null; };
  }, [enabled, projectId, tool.id, onResult, endpoint]);
  useEffect(() => {
    if (
      !job ||
      !projectId ||
      !enabled ||
      ["SUCCEEDED", "FAILED", "CANCELLED"].includes(job.state) ||
      job.waitingForSubmission
    )
      return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let wait = job.media === "video" ? 15000 : 3000;
    async function poll() {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "status", id: job!.id, projectId }),
          signal: abort.signal,
        });
        if (!response.ok) throw Error();
        const result: RenderStatus = await response.json();
        if (abort.signal.aborted) return;
        if (
          result.state === "SUCCEEDED" ||
          result.state === "FAILED" ||
          result.state === "CANCELLED"
        ) {
          rememberJob(projectId, tool.id, result);
          setJob(result);
          if(result.state!==job?.state) {window.dispatchEvent(new Event("vn-account-activity")); router.refresh();}
          onResult(renderResult(result));
        } else {
          wait = Math.min(15000, Math.round(wait * 1.4));
          timer = setTimeout(poll, wait);
        }
      } catch {
        if (!abort.signal.aborted)
          setError(
            en
              ? "Could not check or save this result. Check again to retry the same job; this does not start another render."
              : "Kunne ikke sjekke eller lagre dette resultatet. Sjekk på nytt for å prøve samme jobb igjen; det starter ikke en ny rendring.",
          );
      }
    }
    timer = setTimeout(poll, wait);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [job, projectId, enabled, en, onResult, resync, tool.id, router, endpoint]);
  async function start() {
    if (!ready || submitting.current) return;
    recoveryAbort.current?.abort();
    submitting.current = true;
    setBusy(true);
    setError("");
    const payload = {
      ...selection,
      sourceAssetId: workflow === "concept" ? null : selection.sourceAssetId,
      referenceIds:
        workflow === "video" || workflow === "concept"
          ? []
          : selection.referenceIds,
      workflow,
      toolId: tool.id,
      values,
      engine,
      profile,
      prompt,
      avoid,
      consent,
    };
    const fingerprint = JSON.stringify(payload);
    if (
      requestKey.current.body !== fingerprint ||
      job?.state === "SUCCEEDED" ||
      job?.state === "FAILED" ||
      job?.state === "CANCELLED"
    )
      requestKey.current = { body: fingerprint, id: crypto.randomUUID() };
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, id: requestKey.current.id }),
      });
      // A project switch remounts this action. The accepted server-side job
      // remains in its original project; do not move its result to the new UI.
      if (!mounted.current) return;
      if (!response.ok) {
        const body = response.status === 400 || guest && response.status===429 ? await response.json().catch(() => null) : null;
        if (guest && /Guest (rendering|email) limit reached/.test(body?.error || "")) {
          setError(en ? "You have used the five guest renders for this network, browser or delivery address. Existing results are still available." : "De fem gjestevisualiseringene for nettverket, nettleseren eller e-postadressen er brukt. Du har fortsatt tilgang til tidligere resultater.");
          return;
        }
        if (body?.error === "The current model does not support this reference selection") {
          setError(en ? "This model cannot use the selected references. Remove a reference or use your photo only." : "Modellen kan ikke bruke de valgte referansene. Fjern en referanse eller bruk bare bildet ditt.");
          return;
        }
        if (typeof body?.error === "string" && body.error.startsWith("Furnishing: Empty conflicts")) {
          setError(en ? "Choose another furnishing level or remove the request to add furniture." : "Velg en annen møbleringsgrad eller fjern ønsket om å legge til møbler.");
          return;
        }
        setError(
          response.status === 402
            ? en
              ? "The rendering provider requires available funds."
              : "Rendertjenesten krever tilgjengelige midler."
            : response.status === 403
              ? en
                ? "This operation is unavailable on the rendering account."
                : "Rendertjenestens konto gir ikke tilgang til denne operasjonen."
              : response.status === 429
                ? en
                  ? "The rendering provider is at a usage limit. Check your project renders before retrying."
                  : "Rendertjenesten har nådd en bruksgrense. Sjekk prosjektrendere før du prøver igjen."
                : en
                  ? "Could not submit this render. Retry the same brief or check project renders."
                  : "Kunne ikke sende oppdraget. Prøv samme beskrivelse på nytt eller sjekk prosjektrendere.",
        );
        return;
      }
      const result: RenderStatus = await response.json();
      if (!mounted.current) return;
      rememberJob(projectId, tool.id, result);
      setJob(result);
      window.dispatchEvent(new Event("vn-account-activity"));
      router.refresh();
      onResult(null);
      if (result.outputAssetId) onResult(renderResult(result));
    } catch {
      if (!mounted.current) return;
      setError(
        en
          ? "Connection interrupted. Retry the same brief."
          : "Tilkoblingen ble avbrutt. Prøv samme beskrivelse på nytt.",
      );
    } finally {
      submitting.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function list() {
    try {
      const r = await fetch(
        endpoint + "?" + new URLSearchParams({ projectId, toolId: tool.id }),
      );
      if (!r.ok) throw Error();
      const rows: RenderStatus[] = await r.json();
      setHistory(rows);
      setError(
        rows.length
          ? ""
          : en
            ? "No previous renders."
            : "Ingen tidligere rendere.",
      );
    } catch {
      setError(
        en
          ? "Could not load project renders."
          : "Kunne ikke laste tidligere rendere.",
      );
    }
  }
  const waiting =
    job &&
    !["SUCCEEDED", "FAILED", "CANCELLED"].includes(job.state) &&
    !job.waitingForSubmission;
  const statuses = {
    QUEUED: en ? "Queued" : "I kø",
    RUNNING: en ? "Rendering" : "Rendrer",
    SUCCEEDED: en ? "Saved to the project" : "Lagret i prosjektet",
    FAILED: en ? "Render failed" : "Rendring mislyktes",
    CANCELLED: en ? "Cancelled" : "Avbrutt",
  };
  const snapshot = job?.submissionSettings && typeof job.submissionSettings === "object" && "version" in job.submissionSettings && job.submissionSettings.version === 1 && "requested" in job.submissionSettings
    ? job.submissionSettings.requested as { prompt?: unknown; avoid?: unknown; values?: unknown }
    : null;
  const savedValues = snapshot?.values && typeof snapshot.values === "object" && !Array.isArray(snapshot.values) ? Object.entries(snapshot.values) : [];
  return (
    <div className="primary-action" id="review-render">
      <h2>{en ? "Review and render" : "Se over og generer"}</h2>
      {canSubmit && fundingSource === "noncommercial" && <p>{en ? "VastuNord covers this image. It is free to you." : "VastuNord dekker denne visualiseringen. Den er gratis for deg."}</p>}
      {canSubmit && fundingSource === "acceptance" && <p>{en ? "This submission uses one authorized test attempt." : "Denne innsendingen bruker ett godkjent testforsøk."}</p>}
      {canSubmit && fundingSource === "retail" && <p>{en ? "This image reserves one purchased image unit." : "Dette bildet reserverer én kjøpt bildeenhet."}</p>}
      {canSubmit && <p>{en ? "New results carry a VastuNord watermark." : "Nye resultater får VastuNords vannmerke."}{" "}
        <Link href={(en ? "/en" : "") + "/contact?topic=watermark#contact-form"}>
          {en ? "Request an unmarked copy" : "Be om en kopi uten vannmerke"}
        </Link></p>}
      {enabled && submissionEnabled && workflow !== "concept" && hasDevicePreview && !selection.sourceAssetId && projectId && uploadFormId && (
        <button type="submit" form={uploadFormId} className="button primary" disabled={uploadState === "saving"}>
          {uploadState === "saving"
            ? (en ? "Saving photo…" : "Lagrer bildet…")
            : (en ? "Save photo to project" : "Lagre bildet i prosjektet")}
        </button>
      )}
      {availableUnits !== undefined && availableUnits > 0 && canSubmit && fundingSource && fundingSource !== "noncommercial" && (
        <p>{en ? `${availableUnits} available · ${availableUnits - 1} after reservation` : `${availableUnits} tilgjengelig · ${availableUnits - 1} etter reservasjon`}</p>
      )}
      {canSubmit && (
        <label className="render-consent">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          {en
            ? "Send this photo, selected references and brief to the image generation provider for processing."
            : "Send bildet, valgte referanser og beskrivelsen til bildegenereringstjenesten for behandling."}
        </label>
      )}
      <button
        type="button"
        className="button primary"
        disabled={!ready || busy || Boolean(waiting) || job?.waitingForSubmission}
        onClick={start}
        aria-describedby="action-help"
      >
        {workflow === "video"
          ? en
            ? "Generate walkthrough"
            : "Generer videovandring"
          : workflow === "upscale"
            ? en
              ? "Upscale image"
              : "Oppskaler bilde"
            : tool.id === "room-reimagination" && !en
              ? "Generer rom"
              : tool.id === "garden-design" && values.tidy === true && !en
                ? "Rydd hagen"
              : primaryAction(tool, values)}
      </button>
      <p id="action-help" aria-live="polite">
        {loginUrl
          ? <Link href={loginUrl}>{en ? "Sign in to save and render your photo" : "Logg inn for å lagre og generere"}</Link>
          : !profile
          ? (en ? "This operation is outside your current rendering allowance." : "Denne handlingen er utenfor din tilgjengelige renderkvote.")
          : !enabled || submissionGate === "service"
          ? (en ? "Private rendering is temporarily unavailable." : "Privat generering er midlertidig utilgjengelig.")
          : submissionGate === "shared-capacity"
          ? (en ? "Free rendering capacity is currently unavailable. Your saved images are still available in Studio." : "Gratis visualisering er ikke tilgjengelig akkurat nå. Du finner fortsatt de lagrede bildene dine i Studio.")
          : !submissionEnabled
          ? <>{submissionGate === "expired" ? (en ? "Your test allowance has expired. " : "Testkvoten din har utløpt. ")
            : submissionGate === "held" ? (en ? "Units are held for existing jobs. " : "Enheter er reservert for eksisterende jobber. ")
            : submissionGate === "empty" ? (en ? "You have no available image units. " : "Du har ingen tilgjengelige bildeenheter. ") : ""}
            <Link href={en ? "/en/contact?topic=support#contact-form" : "/contact?topic=support#contact-form"}>{en ? "Contact Studio support" : "Kontakt Studio-brukerstøtte"}</Link></>
          : !projectId
            ? <a href="#source-image">{guest ? en?"Add a guest photo to begin.":"Legg til et gjestebilde for å starte." : en ? "Choose a project or start a private workspace under Source image." : "Velg et prosjekt eller start et privat arbeidsområde under Kildebilde."}</a>
          : unsupportedMode
            ? en
              ? "Choose automatic enhancement without a written brief, or describe an object edit without a brush mask."
              : "Velg automatisk forbedring uten beskrivelse, eller beskriv en endring uten penselmaske."
            : workflow === "concept" && !prompt.trim()
              ? en
                ? "Describe the scene to create."
                : "Beskriv motivet du vil lage."
              : workflow === "style" && !selection.referenceIds.length
                ? <>{en ? "Choose a second project image as the style reference." : "Velg et annet prosjektbilde som stilreferanse."} {onUsePhotoOnly && <button type="button" onClick={onUsePhotoOnly}>{en ? "Use my photo only" : "Bruk bare bildet mitt"}</button>}</>
                : workflow !== "concept" && !selection.sourceAssetId && hasDevicePreview && projectId
                  ? uploadState === "failed"
                    ? (en ? "The photo could not be saved. Check Source image for details and try again." : "Bildet kunne ikke lagres. Se Kildebilde for detaljer og prøv igjen.")
                    : (en ? "Save your selected photo to this private project before generating." : "Lagre det valgte bildet i dette private prosjektet før du genererer.")
                : workflow !== "concept" && !selection.sourceAssetId
                  ? en
                    ? "Choose a saved private project image."
                    : "Velg et lagret privat prosjektbilde."
                  : needsLocation && !prompt.trim()
                    ? en
                      ? "Describe the object or area and the change you want."
                      : "Beskriv området og ønsket endring."
                    : !consent
                      ? (en ? "Confirm that the image generation provider may process your image and brief to enable generation." : "Bekreft at bildegenereringstjenesten kan behandle bildet og beskrivelsen for å aktivere generering.")
                      : ""}
      </p>
      {job && <p role="status">{statuses[job.state]}</p>}
      {job?.state==="SUCCEEDED" && job.media==="image" &&
        <><SessionDelivery key={job.id} id={job.id} en={en} guest={Boolean(guest)}/>
          {hasRenderWatermark(job.submissionSettings) && <Link href={(en?"/en":"")+"/contact?topic=watermark&render="+encodeURIComponent(job.id)+"#contact-form"}>
            {en?"Request construction review of this image":"Be om byggefaglig gjennomgang av bildet"}</Link>}</>}
      {!guest && job && ["SUCCEEDED", "FAILED", "CANCELLED"].includes(job.state) && <RenderUsageNote key={job.id} jobId={job.id} en={en}/>}
      {job?.state === "SUCCEEDED" && <button type="button" onClick={() => {
        setJob(null);
        setConsent(false);
        setError("");
        onResult(null);
        requestKey.current = { id: "", body: "" };
        document.getElementById("desired-result")?.scrollIntoView({ block: "start" });
      }}>{en ? "Create another concept" : "Lag et nytt konsept"}</button>}
      {job && <details className="render-history">
        <summary>{en ? "Saved submission settings" : "Lagrede innstillinger"}</summary>
        {snapshot
          ? <div className="saved-settings">
              {typeof snapshot.prompt === "string" && snapshot.prompt && <p>{snapshot.prompt}</p>}
              {typeof snapshot.avoid === "string" && snapshot.avoid && <p>{en ? "Avoid: " : "Unngå: "}{snapshot.avoid}</p>}
              {savedValues.map(([id, value]) => <p key={id}>{roomLabel(tool.controls.find((control) => control.id === id)?.label ?? id, locale)}: {roomLabel(String(value), locale)}</p>)}
              <p>{en ? "These are the submitted choices; they do not guarantee the result." : "Dette er valgene som ble sendt inn; de garanterer ikke resultatet."}</p>
            </div>
          : <p>{en ? "This older result has no saved settings snapshot." : "Dette eldre resultatet har ingen lagret kopi av innstillingene."}</p>}
      </details>}
      {job?.waitingForSubmission && <p role="status">{en
        ? "Submission is not confirmed. This job will not be submitted automatically; check your project history before starting another."
        : "Innsendingen er ikke bekreftet. Denne jobben sendes ikke automatisk; sjekk prosjekthistorikken før du starter en ny."}</p>}
      {!guest && enabled && job?.state === "SUCCEEDED" && job.outputAssetId && (
        <AssetSharingConsent
          key={job.outputAssetId}
          assetId={job.outputAssetId}
          locale={locale}
        />
      )}
      {error && <p role="status">{error}{" "}<Link href={(en ? "/en" : "") + "/contact?topic=support#contact-form"}>{en ? "Contact support" : "Kontakt brukerstøtte"}</Link></p>}
      {waiting && error && (
        <button
          type="button"
          onClick={() => {
            setError("");
            setResync((i) => i + 1);
          }}
        >
          {en ? "Check again" : "Sjekk på nytt"}
        </button>
      )}
      {enabled && projectId && <>
        <details
          className="render-history"
          onToggle={(e) => {
            if (e.currentTarget.open) void list();
          }}
        >
          <summary>{guest ? en?"Results in this browser":"Resultater i denne nettleseren" : en ? "Project renders" : "Prosjektrendere"}</summary>
          <p className="inspector-help">{en ? "Reopen a saved job without using an attempt." : "Åpne en lagret jobb uten å bruke et forsøk."}</p>
          {history.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={() => {
                recoveryAbort.current?.abort();
                rememberJob(projectId, tool.id, row);
                setJob(row);
                setError("");
                onResult(renderResult(row));
              }}
            >
              {statuses[row.state]} · {row.id.slice(0, 8)}
            </button>
          ))}
        </details>
      </>}
    </div>
  );
}
