"use client";

import Link from "next/link";
import { findTool } from "@vastunord/contracts/tools";
import Image from "next/image";
import { useEffect, useState } from "react";
import { publicHref, type Locale } from "@/lib/i18n";
import { studioAuthQuery, studioReturn } from "@/lib/studio-return";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { RenderStatus } from "@/lib/studio-render";
import { ImageDetails } from "./image-details";

type Project = { id: string; name: string };

export function PrivateRenderGallery({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const pathname = usePathname();
  const router = useRouter();
  const search=useSearchParams();
  const requestedProject=search.get("project"), requestedRender=search.get("render");
  const destination = studioReturn(pathname + "?" + search.toString()) ?? studioReturn(pathname) ?? "/app/renders";
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState("");
  const [renders, setRenders] = useState<RenderStatus[]>([]);
  const [failedThumbnails, setFailedThumbnails] = useState<string[]>([]);
  const [selected, setSelected] = useState<RenderStatus | null>(null);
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
        if (abort.signal.aborted) return;
        setProjects(rows);
        const requested = rows.find(item => item.id === requestedProject);
        setProject(current => requestedProject ? requested?.id ?? "" : rows.some(item => item.id === current) ? current : rows[0]?.id ?? "");
        if (!rows.length || (requestedProject && !requested)) {
          setSelected(null);
          setRenders([]);
          setStatus("ready");
        }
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
    if (!project || (requestedProject && project !== requestedProject)) return;
    const abort = new AbortController();
    fetch(
      `/api/studio/renders?${new URLSearchParams(project === requestedProject && requestedRender ? {projectId: project, id: requestedRender} : {projectId: project})}`,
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
        setSelected(project === requestedProject && requestedRender ? rows.find(r => r.id === requestedRender && r.state === "SUCCEEDED" && r.outputAssetId) ?? null : null);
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
      aria-label={en ? "Private renders" : "Private bilder"}
    >
      {selected?.outputAssetId && selected.id === requestedRender && project === requestedProject && status === "ready" ? (
        <ImageDetails key={selected.id} row={selected} assetId={selected.outputAssetId}
          locale={locale} projectId={project} projectName={projects.find(item=>item.id===project)?.name}/>
      ) : <><h2 id="private-renders-title">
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
          <Link href="/app/">{en ? "Try Studio for free" : "Prøv Studio gratis"}</Link>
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
                window.history.replaceState(null, "", window.location.pathname);
                setStatus("loading");
              }}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}
      {requestedRender && status === "ready" && !selected && <p role="status">{en ? "This saved result is unavailable in this project." : "Dette lagrede resultatet er ikke tilgjengelig i prosjektet."} <Link href="/app/my-studio">{en ? "My Studio" : "Mitt Studio"}</Link></p>}
      {status === "ready" && project && !renders.length && !requestedRender && (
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
              router.push(pathname + "?" + new URLSearchParams({project,render:row.id}), {scroll: false});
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
      </>}
    </section>
  );
}
