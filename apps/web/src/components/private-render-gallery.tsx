"use client";

import Link from "next/link";
import { findTool } from "@vastunord/contracts/tools";
import Image from "next/image";
import { useEffect, useState } from "react";
import { publicHref, type Locale } from "@/lib/i18n";
import { studioAuthQuery, studioReturn } from "@/lib/studio-return";
import { usePathname, useSearchParams } from "next/navigation";
import type { RenderStatus } from "@/lib/studio-render";
import { useImagePair } from "./use-image-pair";

type Project = { id: string; name: string };

export function PrivateRenderGallery({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const destination = studioReturn(usePathname()) ?? "/app/renders";
  const search=useSearchParams();
  const requestedProject=search.get("project"), requestedRender=search.get("render");
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState("");
  const [renders, setRenders] = useState<RenderStatus[]>([]);
  const [failedThumbnails, setFailedThumbnails] = useState<string[]>([]);
  const [selected, setSelected] = useState<RenderStatus | null>(null);
  const [divider, setDivider] = useState(50);
  const pair = useImagePair(selected?.sourceAssetId, selected?.outputAssetId, selected?.sourceSize, selected?.outputSize);
  const differentProportions = pair.different;
  const [sourceError, setSourceError] = useState(false);
  const [outputError, setOutputError] = useState(false);
  const [status, setStatus] = useState<
    "loading" | "ready" | "signin" | "error"
  >("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/projects", { signal: abort.signal, cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          setProjects([]);
          setProject("");
          setRenders([]);
          setSelected(null);
          setStatus("signin");
          return;
        }
        // A verified first-time user has no personal workspace yet; the
        // projects API reports that case as 403. Offer the empty state.
        if (response.status === 403) {
          setProjects([]);
          setProject("");
          setRenders([]);
          setSelected(null);
          setStatus("ready");
          return;
        }
        if (!response.ok) throw new Error("Projects unavailable");
        const rows = (await response.json()) as Project[];
        setProjects(rows);
        setProject((current) =>
          rows.find(item=>item.id===requestedProject)?.id ??
            (rows.some(item=>item.id===current)?current:rows[0]?.id??""),
        );
        if (!rows.length) setStatus("ready");
      })
      .catch(() => {
        if (!abort.signal.aborted) {
          setRenders([]);
          setSelected(null);
          setStatus("error");
        }
      });
    return () => abort.abort();
  }, [attempt,requestedProject]);

  useEffect(() => {
    if (!project) return;
    const abort = new AbortController();
    fetch(
      `/api/studio/renders?${new URLSearchParams({ projectId: project })}`,
      { signal: abort.signal, cache: "no-store" },
    )
      .then(async (response) => {
        if (response.status === 401) {
          setProjects([]);
          setProject("");
          setRenders([]);
          setSelected(null);
          setStatus("signin");
          return;
        }
        if (!response.ok) throw new Error("Renders unavailable");
        const rows = (await response.json()) as RenderStatus[];
        if (abort.signal.aborted) return;
        if(project===requestedProject) setSelected(rows.find(r=>r.id===requestedRender && r.state==="SUCCEEDED" && r.outputAssetId)??null);
        setRenders(
          rows.filter((row) => row.state === "SUCCEEDED" && row.outputAssetId),
        );
        setStatus("ready");
      })
      .catch(() => {
        if (!abort.signal.aborted) {
          setRenders([]);
          setSelected(null);
          setStatus("error");
        }
      });
    return () => abort.abort();
  }, [project, attempt,requestedProject,requestedRender]);

  const url = (id: string) => `/api/assets/${encodeURIComponent(id)}/download`;
  return (
    <section
      className="vn-private-renders"
      aria-labelledby="private-renders-title"
    >
      <h2 id="private-renders-title">
        {en ? "Your private renders" : "Dine private bilder"}
      </h2>
      <p>
        {en
          ? "Saved results are visible only to you."
          : "Lagrede resultater er bare synlige for deg."}
      </p>
      {status === "loading" && (
        <p role="status">{en ? "Loading projects…" : "Laster prosjekter…"}</p>
      )}
      {status === "signin" && (
        <p>
          <Link href={publicHref("/login", locale) + "?" + studioAuthQuery(false, destination)}>
            {en
              ? "Sign in to see your renders"
              : "Logg inn for å se bildene dine"}
          </Link>
        </p>
      )}
      {status === "error" && (
        <p role="alert">
          {en
            ? "Could not load saved renders."
            : "Kunne ikke laste lagrede bilder."}{" "}
          <button
            onClick={() => {
              setStatus("loading");
              setFailedThumbnails([]);
              setAttempt((n) => n + 1);
            }}
          >
            {en ? "Try again" : "Prøv igjen"}
          </button>
        </p>
      )}
      {status === "ready" && !projects.length && (
        <p>
          {en
            ? "Start a private workspace to save renders."
            : "Start et privat arbeidsområde for å lagre bilder."}{" "}
          <Link href="/app/">{en ? "Open Studio" : "Åpne Studio"}</Link>
        </p>
      )}
      {projects.length > 0 && (
        <div role="group" aria-label={en ? "Project" : "Prosjekt"}>
          {projects.map((item) => (
            <button
              key={item.id}
              aria-pressed={project === item.id}
              onClick={() => {
                if (item.id === project) return;
                setProject(item.id);
                setRenders([]);
                setFailedThumbnails([]);
                setSelected(null);
                setStatus("loading");
              }}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}
      {status === "ready" && project && !renders.length && (
        <p>
          {en
            ? "No saved renders in this project yet."
            : "Ingen lagrede bilder i dette prosjektet ennå."}
        </p>
      )}
      <div className="vn-private-render-grid">
        {renders.map((row) => (
          <button
            key={row.id}
            onClick={() => {
              setSelected(row);
              setDivider(50);
              setSourceError(false);
              setOutputError(false);
            }}
          >
            {row.media === "image" && row.outputAssetId && !failedThumbnails.includes(row.id) ? (
              <Image
                unoptimized
                width={768}
                height={512}
                src={url(row.outputAssetId)}
                alt=""
                onError={() => setFailedThumbnails((ids) => ids.includes(row.id) ? ids : [...ids, row.id])}
              />
            ) : row.media === "image" ? (
              <span>{en ? "Preview unavailable" : "Forhåndsvisning utilgjengelig"}</span>
            ) : (
              <span>{en ? "Saved video" : "Lagret video"}</span>
            )}
            <strong>{findTool(row.toolId)?.name ?? row.toolId}</strong>
            <span>{projects.find(item => item.id === project)?.name}</span>
            {row.createdAt && <time dateTime={row.createdAt}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Oslo" }).format(new Date(row.createdAt))}</time>}
            <span>{en ? "View result" : "Se resultat"} · {row.id.slice(-6)}</span>
          </button>
        ))}
      </div>
      {selected?.outputAssetId && (
        <div className="vn-private-result">
          <h3>{en ? "Saved result" : "Lagret resultat"}</h3>
          {outputError && (
            <p role="alert">
              {en
                ? "The saved result could not be loaded. Try opening it again."
                : "Det lagrede resultatet kunne ikke lastes. Prøv å åpne det igjen."}
            </p>
          )}
          {sourceError && (
            <p role="alert">
              {en
                ? "The original image is unavailable, so comparison is temporarily unavailable. You can still view the saved result."
                : "Originalbildet er ikke tilgjengelig, så sammenligning er midlertidig utilgjengelig. Du kan fortsatt se det lagrede resultatet."}
            </p>
          )}
          {selected.media === "image" && !selected.sourceAssetId && (
            <p role="status">
              {en
                ? "No original image is recorded for this result, so comparison is unavailable."
                : "Det finnes ikke noe registrert originalbilde for dette resultatet, så sammenligning er utilgjengelig."}
            </p>
          )}
          {selected.media === "image" ? (
            <div className="vn-private-comparison" data-pair={differentProportions && !sourceError && !outputError}>
              {!outputError && <Image
                unoptimized
                width={selected.outputSize?.width ?? 768}
                height={selected.outputSize?.height ?? 512}
                src={url(selected.outputAssetId)}
                alt={en ? "Generated image" : "Generert bilde"}
                onLoad={({currentTarget}) => pair.measureResult(currentTarget)}
                onError={() => setOutputError(true)}
              />}
              {outputError && selected.sourceAssetId && !sourceError && <Image
                unoptimized width={selected.sourceSize?.width ?? 768} height={selected.sourceSize?.height ?? 512}
                src={url(selected.sourceAssetId)} alt={en ? "Original image" : "Originalbilde"}
                onError={() => setSourceError(true)}
              />}
              {selected.sourceAssetId && !sourceError && !outputError && (
                <div
                  className="vn-private-comparison-before"
                  style={differentProportions ? undefined : { clipPath: `inset(0 ${100 - divider}% 0 0)` }}
                >
                  <Image
                    unoptimized
                    width={selected.sourceSize?.width ?? 768}
                    height={selected.sourceSize?.height ?? 512}
                    src={url(selected.sourceAssetId)}
                    alt={en ? "Original image" : "Originalbilde"}
                    onLoad={({currentTarget}) => pair.measureSource(currentTarget)}
                    onError={() => setSourceError(true)}
                  />
                </div>
              )}
            </div>
          ) : (
            <video controls src={url(selected.outputAssetId)} />
          )}
          {differentProportions && !sourceError && !outputError && <p>{en ? "Original and result have different proportions. Original first, result second." : "Originalen og resultatet har ulike proporsjoner. Originalen vises først, deretter resultatet."}</p>}
          {selected.media === "image" && selected.sourceAssetId && !sourceError && !outputError && !differentProportions && (
            <label>
              {en
                ? "Compare original and result"
                : "Sammenlign original og resultat"}
              <input
                type="range"
                min="0"
                max="100"
                value={divider}
                onChange={(event) => setDivider(Number(event.target.value))}
              />
            </label>
          )}
          <p>
            {!outputError && <><a href={url(selected.outputAssetId) + "?attachment=1"}>
              {en ? "Download result" : "Last ned resultat"}
            </a>{" "}·{" "}</>}
            <Link href={`/app/tools/${encodeURIComponent(selected.toolId)}`}>
              {en ? "Open Studio" : "Åpne Studio"}
            </Link>
          </p>
        </div>
      )}
    </section>
  );
}
