"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { findTool } from "@vastunord/contracts/tools";
import { prajnaProfiles, type RenderStatus } from "@/lib/studio-render";
import type { Locale } from "@/lib/i18n";
import type { ImageLibraryPage, LibraryImage } from "@/lib/image-library";
import { ResultWorkspaceLinks, SavedDownload } from "./saved-result-actions";
import { useImagePair } from "./use-image-pair";
import { hasRenderWatermark } from "@/lib/render-output-policy";
import { SessionDelivery } from "./guest-source";

const assetUrl = (id: string) => "/api/assets/" + encodeURIComponent(id) + "/download";
const subscribeFullscreen = (notify: () => void) => {
  document.addEventListener("fullscreenchange", notify);
  return () => document.removeEventListener("fullscreenchange", notify);
};

function profileLabel(settings: unknown) {
  if (!settings || typeof settings !== "object" || !("resolved" in settings)) return;
  const resolved = settings.resolved;
  if (!resolved || typeof resolved !== "object" || !("profile" in resolved)) return;
  return prajnaProfiles.find((profile) => profile.id === resolved.profile)?.label;
}

function useLibraryImage(id: string, locale: Locale) {
  const [image, setImage] = useState<LibraryImage>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/account/images?" + new URLSearchParams({ id, locale }), {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw Error();
        const row = ((await response.json()) as ImageLibraryPage).images.find((item) => item.id === id);
        if (typeof row?.favorite !== "boolean") throw Error();
        if (!controller.signal.aborted) {
          setImage(row);
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [id, locale, attempt]);
  async function toggle() {
    if (!image || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/account/images", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [id], favorite: !image.favorite }),
      });
      if (!response.ok) throw Error();
      setImage({ ...image, favorite: !image.favorite });
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return { image, busy, failed, toggle, retry: () => setAttempt((n) => n + 1) };
}

export function ImageDetails({
  row,
  assetId,
  projectId,
  projectName,
  locale,
}: {
  row: RenderStatus;
  assetId: string;
  projectId: string;
  projectName?: string;
  locale: Locale;
}) {
  const en = locale === "en";
  const workflow = findTool(row.toolId)?.name ?? row.toolId;
  const library = useLibraryImage(assetId, locale);
  const heading = useRef<HTMLHeadingElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const fullSupported = useSyncExternalStore(
    subscribeFullscreen,
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );
  const full = useSyncExternalStore(
    subscribeFullscreen,
    () => !!viewer.current && document.fullscreenElement === viewer.current,
    () => false,
  );
  const [fullError, setFullError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [compare, setCompare] = useState(true);
  const [divider, setDivider] = useState(50);
  const [sourceError, setSourceError] = useState(false);
  const [outputError, setOutputError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [intrinsic, setIntrinsic] = useState<{ width: number; height: number }>();
  const pair = useImagePair(row.sourceAssetId, assetId, row.sourceSize, row.outputSize);
  const canCompare = row.media === "image" && !!row.sourceAssetId && !sourceError && !outputError;
  const comparing = compare && canCompare;
  const separate = comparing && pair.different;
  const size = intrinsic ?? row.outputSize;
  const knownProfile = profileLabel(row.submissionSettings);
  const when = row.createdAt
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Europe/Oslo",
      }).format(new Date(row.createdAt))
    : undefined;
  const format = row.outputMimeType?.split("/")[1]?.toUpperCase();
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, []);
  async function fullscreen() {
    try {
      if (document.fullscreenElement === viewer.current) await document.exitFullscreen();
      else await viewer.current?.requestFullscreen();
      setFullError(false);
    } catch {
      setFullError(true);
    }
  }
  function retryImages() {
    setOutputError(false);
    setSourceError(false);
    setLoadAttempt((n) => n + 1);
  }
  const original = row.sourceAssetId ? assetUrl(row.sourceAssetId) : null;
  const output = assetUrl(assetId);
  const retry = loadAttempt ? "?retry=" + loadAttempt : "";
  const storedDate = when && <time dateTime={row.createdAt}>{when}</time>;
  return (
    <article className="saved-detail">
      <header className="saved-detail-head">
        <div>
          <p className="saved-project">{projectName}</p>
          <h1 tabIndex={-1} ref={heading}>
            {workflow}
          </h1>
          <p className="saved-state">
            <span aria-hidden="true">✓</span> {en ? "Saved privately" : "Lagret privat"}
          </p>
        </div>
        {!outputError && <SavedDownload english={en} href={output} />}
      </header>
      {row.state==="SUCCEEDED" && row.media==="image" &&
        <details><summary>{en?"Email results or request construction review":"Send resultater eller be om byggefaglig gjennomgang"}</summary>
          <SessionDelivery id={row.id} en={en} guest={false}/>
          {hasRenderWatermark(row.submissionSettings) && <Link href={(en?"/en":"")+"/contact?topic=watermark&render="+encodeURIComponent(row.id)+"#contact-form"}>
            {en?"Request construction review of this image":"Be om byggefaglig gjennomgang av bildet"}</Link>}</details>}
      <div className="saved-detail-grid">
        <div className="saved-viewer" ref={viewer}>
          <div className="saved-view-tools" aria-label={en ? "Viewer controls" : "Visningsvalg"}>
            {canCompare && (
              <button type="button" aria-pressed={comparing} onClick={() => setCompare(!compare)}>
                {en ? "Compare" : "Sammenlign"}
              </button>
            )}
            {row.media === "image" && (
              <>
                <button type="button" disabled={zoom === 1} onClick={() => setZoom(1)}>
                  {en ? "Fit" : "Tilpass"}
                </button>
                <button
                  type="button"
                  disabled={zoom === 1}
                  aria-label={en ? "Zoom out" : "Zoom ut"}
                  onClick={() => setZoom((n) => Math.max(1, n - 0.5))}
                >
                  −
                </button>
                <span>{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  disabled={zoom === 3}
                  aria-label={en ? "Zoom in" : "Zoom inn"}
                  onClick={() => setZoom((n) => Math.min(3, n + 0.5))}
                >
                  +
                </button>
              </>
            )}
            {fullSupported && (
              <button type="button" aria-pressed={full} onClick={fullscreen}>
                {en ? "Full screen" : "Fullskjerm"}
              </button>
            )}
            {fullError && (
              <span role="alert">{en ? "Full screen is unavailable." : "Fullskjerm er utilgjengelig."}</span>
            )}
          </div>
          {outputError && (
            <p role="alert">
              {en ? "The saved result could not be loaded." : "Det lagrede resultatet kunne ikke lastes."}{" "}
              <button onClick={retryImages}>{en ? "Retry images" : "Last inn bilder på nytt"}</button>
            </p>
          )}
          {sourceError && (
            <p role="alert">
              {en
                ? "The original image is unavailable. You can still view the saved result."
                : "Originalbildet er utilgjengelig. Du kan fortsatt se det lagrede resultatet."}{" "}
              <button onClick={retryImages}>{en ? "Retry images" : "Last inn bilder på nytt"}</button>
            </p>
          )}
          {row.media === "image" && !original && (
            <p role="status">
              {en
                ? "No original image is recorded for this result, so comparison is unavailable."
                : "Ingen original er registrert for resultatet. Sammenligning er utilgjengelig."}
            </p>
          )}
          {row.media === "video" ? (
            <video controls src={output + retry} onError={() => setOutputError(true)} />
          ) : (
            <div
              className="saved-pan"
              aria-busy={!intrinsic && !outputError}
              tabIndex={zoom > 1 ? 0 : undefined}
              aria-label={zoom > 1 ? (en ? "Scroll enlarged image" : "Panorer forstørret bilde") : undefined}
            >
              {!intrinsic && !outputError && (
                <div className="saved-loading">{en ? "Loading image…" : "Laster bilde…"}</div>
              )}
              <div
                className="vn-private-comparison"
                data-pair={separate}
                style={{ width: zoom * 100 + "%", "--result-zoom": zoom } as CSSProperties}
              >
                {!outputError && (
                  <Image
                    unoptimized
                    src={output + retry}
                    width={row.outputSize?.width ?? 768}
                    height={row.outputSize?.height ?? 512}
                    alt={en ? "Generated image" : "Generert bilde"}
                    onLoad={({ currentTarget: image }) => {
                      pair.measureResult(image);
                      setIntrinsic({ width: image.naturalWidth, height: image.naturalHeight });
                    }}
                    onError={() => setOutputError(true)}
                  />
                )}
                {outputError && original && !sourceError && (
                  <Image
                    unoptimized
                    src={original + retry}
                    width={row.sourceSize?.width ?? 768}
                    height={row.sourceSize?.height ?? 512}
                    alt={en ? "Original image" : "Originalbilde"}
                    onError={() => setSourceError(true)}
                  />
                )}
                {original && comparing && (
                  <div
                    className="vn-private-comparison-before"
                    style={separate ? undefined : { clipPath: `inset(0 ${100 - divider}% 0 0)` }}
                  >
                    <Image
                      unoptimized
                      src={original + retry}
                      width={row.sourceSize?.width ?? 768}
                      height={row.sourceSize?.height ?? 512}
                      alt={en ? "Original image" : "Originalbilde"}
                      onLoad={({ currentTarget: image }) => pair.measureSource(image)}
                      onError={() => setSourceError(true)}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
          {comparing && !separate && (
            <label className="saved-divider">
              {en ? "Compare original and result" : "Sammenlign original og resultat"}
              <input
                type="range"
                min="0"
                max="100"
                value={divider}
                onChange={(event) => setDivider(Number(event.target.value))}
              />
            </label>
          )}
          {separate && (
            <p>
              {en
                ? "Original and result have different proportions. Original first, result second."
                : "Originalen og resultatet har ulike proporsjoner. Originalen vises først, resultatet deretter."}
            </p>
          )}
        </div>
        <aside className="saved-context">
          <h2>{en ? "Image details" : "Bildedetaljer"}</h2>
          <dl>
            {library.image?.title && (
              <>
                <dt>{en ? "Image" : "Bilde"}</dt>
                <dd>{library.image.title}</dd>
              </>
            )}
            {projectName && (
              <>
                <dt>{en ? "Project" : "Prosjekt"}</dt>
                <dd>
                  <Link href={"/app/projects/" + encodeURIComponent(projectId)}>{projectName}</Link>
                </dd>
              </>
            )}
            <dt>{en ? "Workflow" : "Arbeidsflyt"}</dt>
            <dd>{workflow}</dd>
            {row.state === "SUCCEEDED" && (
              <>
                <dt>{en ? "Render status" : "Renderstatus"}</dt>
                <dd>{en ? "Completed" : "Fullført"}</dd>
              </>
            )}
            {knownProfile && (
              <>
                <dt>{en ? "Model" : "Modell"}</dt>
                <dd>{knownProfile}</dd>
              </>
            )}
            {storedDate && (
              <>
                <dt>{en ? "Created" : "Opprettet"}</dt>
                <dd>{storedDate}</dd>
              </>
            )}
            {size && (
              <>
                <dt>{en ? "Dimensions" : "Bildestørrelse"}</dt>
                <dd>
                  {size.width} × {size.height} px
                </dd>
              </>
            )}
            {format && (
              <>
                <dt>Format</dt>
                <dd>{format}</dd>
              </>
            )}
          </dl>
          {row.media === "image" && (
            <div className="saved-favorite">
              <button
                type="button"
                disabled={!library.image || library.busy}
                aria-pressed={library.image?.favorite ?? false}
                onClick={library.toggle}
              >
                <span aria-hidden="true">{library.image?.favorite ? "★" : "☆"}</span>{" "}
                {en ? "Favorite" : "Favoritt"}
              </button>
              {library.failed && (
                <span>
                  {en ? "Favorite status unavailable." : "Favorittstatus utilgjengelig."}{" "}
                  <button onClick={library.retry}>{en ? "Try again" : "Prøv igjen"}</button>
                </span>
              )}
            </div>
          )}
          {original && !sourceError && (
            <a href={original + "?attachment=1"}>{en ? "Download original" : "Last ned original"}</a>
          )}
          <ResultWorkspaceLinks
            english={en}
            toolId={row.toolId}
            projectId={projectId}
            sourceId={row.sourceAssetId}
          />
        </aside>
      </div>
    </article>
  );
}
