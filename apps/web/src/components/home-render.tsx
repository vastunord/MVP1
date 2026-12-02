"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { SessionDelivery } from "./guest-source";
import type { RenderStatus } from "@/lib/studio-render";

type Run = { id: string; projectId?: string; assetIds: string[]; files: File[]; text: string; ratio: string };

async function post(path: string, payload: object, headers: Record<string, string> = {}) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error === "Daily Studio limit reached" ? "allowance" : "unavailable");
  }
  return response.json();
}

export function HomeRender({ en, files, text, ratio }: { en: boolean; files: File[]; text: string; ratio: string }) {
  const active = useRef<Run | undefined>(undefined);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [job, setJob] = useState<RenderStatus>();
  const [projectId, setProjectId] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (job?.state !== "RUNNING" || !projectId) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const result = await post("/api/studio/renders", {action:"status", id:job.id, projectId});
        if (!cancelled) setJob(result);
      } catch {
        if (!cancelled) setNotice(en ? "Status is temporarily unavailable." : "Status er midlertidig utilgjengelig.");
      }
    }, 5000);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [job, projectId, en, refresh]);

  const ratioSupported = ["Auto", "1:1", "16:9"].includes(ratio);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !ratioSupported) return;
    submitting.current = true;
    setBusy(true);
    setNotice("");
    const previous = active.current;
    const run = previous?.text === text && previous.ratio === ratio && previous.files.length === files.length &&
      previous.files.every((file, index) => file === files[index])
      ? previous : {id:crypto.randomUUID(),assetIds:[],files,text,ratio};
    active.current = run;
    try {
      if (!run.projectId) {
        const project = await post("/api/projects", { name: en ? "Room concept" : "Romkonsept" }, { "Idempotency-Key": run.id });
        run.projectId = project.id;
      }
      if (!run.projectId) throw Error();
      setProjectId(run.projectId);
      while (run.assetIds.length < run.files.length) {
        const file = run.files[run.assetIds.length];
        const response = await fetch("/api/projects/" + encodeURIComponent(run.projectId) + "/assets", {
          method: "POST", headers: { "Content-Type": file.type }, body: file,
        });
        if (!response.ok) throw Error();
        const { assetId } = await response.json();
        if (typeof assetId !== "string" || !assetId) throw Error();
        run.assetIds.push(assetId);
      }
      const result = await post("/api/studio/renders", {
        id: run.id, projectId: run.projectId, toolId: "room-reimagination",
        workflow: run.assetIds.length ? "design" : "concept", sourceAssetId: run.assetIds[0] ?? null,
        referenceIds: run.assetIds.slice(1), values: ratio === "Auto" ? {} : {ratio}, engine: "fast",
        prompt: text.trim(), consent: true,
      });
      setJob(result);
      window.dispatchEvent(new Event("vn:render-allowance"));
    } catch (error) {
      setNotice(error instanceof Error && error.message === "allowance"
        ? (en ? "You have used today’s free allowance." : "Du har brukt dagens gratiskvote.")
        : (en ? "Submission could not be confirmed. Retry the same draft to check the existing request." : "Innsendingen kunne ikke bekreftes. Prøv samme utkast igjen for å sjekke forespørselen."));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (job?.state === "SUCCEEDED" && job.outputAssetId) return <div className="home-render-result">
    {/* The completed image is a private, authenticated export. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={"/api/assets/" + encodeURIComponent(job.outputAssetId) + "/download"} alt={en?"Rendered room concept":"Generert romkonsept"}/>
    <SessionDelivery id={job.id} en={en} guest={false}/>
  </div>;
  if (job?.state === "RUNNING") return <>
    <p role="status">{notice || (en ? "Your render is in progress." : "Bildet genereres.")}</p>
    {notice && <button type="button" onClick={() => {setNotice("");setRefresh(value => value + 1);}}>{en?"Check status":"Sjekk status"}</button>}
  </>;
  if (job && ["FAILED","CANCELLED"].includes(job.state)) return <p role="status">{en?"The render did not complete. Edit the brief to start again.":"Genereringen ble ikke fullført. Rediger utkastet for å prøve igjen."}</p>;
  return <form className="home-render-consent" onSubmit={submit}>
    <p>{en?"This generation produces one image at the provider’s native resolution using Prajñā Lite.":"Genereringen lager ett bilde i leverandørens opprinnelige oppløsning med Prajñā Lite."}</p>
    <label><input type="checkbox" required disabled={busy}/> {en
      ? "I have permission to use these images and agree that MNML may process them and my brief to create this render."
      : "Jeg har tillatelse til å bruke bildene og godtar at MNML behandler dem og utkastet for å lage denne visualiseringen."}</label>
    {!ratioSupported && <p>{en?"Choose Auto, 1:1 or 16:9 for this production model.":"Velg Auto, 1:1 eller 16:9 for denne modellen."}</p>}
    <button type="submit" className="review-download" disabled={busy || !ratioSupported}>{busy?(en?"Submitting…":"Sender …"):(en?"Render image":"Generer bilde")}</button>
    {notice && <p role="alert">{notice}</p>}
  </form>;
}
