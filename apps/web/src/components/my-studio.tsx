"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import type { ImageLibraryPage, LibraryImage } from "@/lib/image-library";
import "./my-studio.css";

type Kind = "all" | "upload" | "result";
const defaults = {
  kind: "all" as Kind,
  q: "",
  project: "",
  days: "",
  favorite: false,
  sort: "newest",
  page: 1,
};
type Filters = typeof defaults;
type Content = {
  key: string;
  page?: ImageLibraryPage;
  error?: "signin" | "load";
};
const file = (id: string) =>
  "/api/assets/" + encodeURIComponent(id) + "/download";
const projectHref = (id: string) => "/app/projects/" + encodeURIComponent(id);
const imageDate = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "nb-NO", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Europe/Oslo",
  }).format(new Date(iso));

function Thumbnail({
  image,
  locale,
  eager = false,
}: {
  image: LibraryImage;
  locale: Locale;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <span className="ms-fallback">
        {locale === "en"
          ? "Preview unavailable"
          : "Forhåndsvisning utilgjengelig"}
      </span>
    );
  return (
    <Image
      unoptimized
      loading={eager ? "eager" : "lazy"}
      src={file(image.id)}
      width={image.width || 640}
      height={image.height || 480}
      alt=""
      onError={() => setFailed(true)}
    />
  );
}

function Heart({ active }: { active: boolean }) {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={active ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    >
      <path d="M20.6 5.5a5 5 0 0 0-7.1 0L12 7l-1.5-1.5a5 5 0 0 0-7.1 7.1L12 21l8.6-8.4a5 5 0 0 0 0-7.1Z" />
    </svg>
  );
}

export function MyStudio({
  locale,
  accountId,
  initialKind = "all",
  initialProject = "",
}: {
  locale: Locale;
  accountId: string;
  initialKind?: Kind;
  initialProject?: string;
}) {
  const en = locale === "en";
  const [filters, setFilters] = useState<Filters>({
    ...defaults,
    kind: initialKind,
    project: initialProject,
  });
  const [content, setContent] = useState<Content | null>(null);
  const [projects, setProjects] = useState<ImageLibraryPage["projects"]>([]);
  const [revision, setRevision] = useState(0);
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [selection, setSelection] = useState<LibraryImage[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [preview, setPreview] = useState<LibraryImage | null>(null);
  const [downloads, setDownloads] = useState<LibraryImage[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const restoreSelection = useRef(true);
  const storageKey = "vn-my-studio-selection:" + accountId;
  function remember(rows: LibraryImage[]) {
    setSelection(rows);
    try {
      if (rows.length)
        sessionStorage.setItem(
          storageKey,
          JSON.stringify(rows.map((row) => row.id)),
        );
      else sessionStorage.removeItem(storageKey);
    } catch {
      /* Selections still work in memory when session storage is disabled. */
    }
  }
  const params = new URLSearchParams({
    kind: filters.kind,
    q: filters.q.trim(),
    sort: filters.sort,
    page: String(filters.page),
    locale,
  });
  if (filters.project) params.set("project", filters.project);
  if (filters.days) params.set("days", filters.days);
  if (filters.favorite) params.set("favorite", "1");
  const query = params.toString();
  const key = query + "#" + revision;
  const current = content?.key === key ? content : null;
  const results = current?.page;
  const active =
    filters.kind !== "all" ||
    Boolean(
      filters.q ||
      filters.project ||
      filters.days ||
      filters.favorite ||
      filters.sort !== "newest",
    );
  const labels: Record<Kind, string> = {
    all: en ? "All images" : "Alle bilder",
    upload: en ? "Uploads" : "Opplastinger",
    result: en ? "Generated results" : "Genererte resultater",
  };

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/account/images?" + query, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          if (!controller.signal.aborted) {
            setContent({
              key,
              error: response.status === 401 ? "signin" : "load",
            });
            if (response.status === 401) {
              setSelection([]);
              setProjects([]);
              setPreview(null);
              setDownloads([]);
              try {
                sessionStorage.removeItem(storageKey);
              } catch {
                /* Storage can be disabled. */
              }
              dialog.current?.close();
            }
          }
          return;
        }
        const page: ImageLibraryPage = await response.json();
        if (!controller.signal.aborted) {
          setProjects(page.projects);
          setContent({ key, page });
          // Only restore IDs that the current account just retrieved. Never store image data or URLs.
          if (restoreSelection.current) {
            restoreSelection.current = false;
            try {
              const ids: unknown = JSON.parse(
                sessionStorage.getItem(storageKey) ?? "[]",
              );
              const rows = Array.isArray(ids)
                ? page.images.filter((row) => ids.includes(row.id))
                : [];
              if (rows.length) {
                setSelecting(true);
                setSelection(rows);
              }
            } catch {
              /* Missing, stale and invalid browser selections are optional. */
            }
          }
          const lastPage = Math.max(1, Math.ceil(page.total / page.pageSize));
          if (filters.page > lastPage)
            setFilters((previous) => ({ ...previous, page: lastPage }));
        }
      } catch {
        if (!controller.signal.aborted) setContent({ key, error: "load" });
      }
    }, 160);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [key, query, filters.page, storageKey]);

  function change(next: Partial<Filters>) {
    setFilters((previous) => ({ ...previous, page: 1, ...next }));
    restoreSelection.current = false;
    remember([]);
    setFeedback("");
  }
  function toggle(image: LibraryImage) {
    remember(
      selection.some((row) => row.id === image.id)
        ? selection.filter((row) => row.id !== image.id)
        : [...selection, image],
    );
  }
  async function favorite(images: LibraryImage[], value: boolean) {
    if (working || !images.length) return;
    setWorking(true);
    setFeedback("");
    try {
      const response = await fetch("/api/account/images", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: images.map((row) => row.id),
          favorite: value,
        }),
      });
      if (response.status === 401) {
        remember([]);
        setPreview(null);
        setDownloads([]);
        dialog.current?.close();
        setProjects([]);
        setContent({ key, error: "signin" });
        return;
      }
      if (!response.ok) throw Error();
      remember([]);
      setRevision((version) => version + 1);
      setFeedback(
        value
          ? en
            ? "Saved to favorites."
            : "Lagret i favoritter."
          : en
            ? "Removed from favorites."
            : "Fjernet fra favoritter.",
      );
    } catch {
      setFeedback(
        en
          ? "Could not confirm the change. Refresh and try again."
          : "Kunne ikke bekrefte endringen. Oppdater og prøv igjen.",
      );
    } finally {
      setWorking(false);
    }
  }
  function openPreview(image: LibraryImage) {
    setPreview(image);
    setDownloads([]);
    dialog.current?.showModal();
  }
  function openDownloads() {
    setDownloads([...selection]);
    setPreview(null);
    dialog.current?.showModal();
  }

  return (
    <section className="my-studio" aria-labelledby="my-studio-title">
      <header className="ms-head">
        <div>
          <h1 id="my-studio-title">{en ? "My Studio" : "Mitt Studio"}</h1>
          <p>
            {en
              ? "Your private project images and saved designs."
              : "Dine private prosjektbilder og lagrede design."}
          </p>
        </div>
        <Link className="ms-primary" href="/app/library">
          {en ? "Try Studio for free" : "Prøv Studio gratis"} <span aria-hidden="true">↗</span>
        </Link>
      </header>
      <nav
        className="ms-shortcuts"
        aria-label={en ? "Your workspace" : "Ditt arbeidsområde"}
      >
        <Link href="/app/projects">
          {en ? "My projects" : "Mine prosjekter"}{" "}
          <span aria-hidden="true">↗</span>
        </Link>
        <Link href="/app/dashboard#current-renders">
          {en ? "Recent activity" : "Nylig aktivitet"}{" "}
          <span aria-hidden="true">↗</span>
        </Link>
      </nav>
      <div className="ms-tools">
        <div
          className="ms-kinds"
          role="group"
          aria-label={en ? "Image type" : "Bildetype"}
        >
          {(["all", "upload", "result"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={filters.kind === kind}
              onClick={() => change({ kind })}
            >
              {labels[kind]}
            </button>
          ))}
          <button
            className="ms-fav-filter"
            type="button"
            aria-pressed={filters.favorite}
            onClick={() => change({ favorite: !filters.favorite })}
          >
            <Heart active={filters.favorite} />{" "}
            {en ? "Favorites" : "Favoritter"}
          </button>
        </div>
        <div className="ms-controls">
          <label className="ms-query">
            {en ? "Search images" : "Søk i bilder"}
            <input
              type="search"
              value={filters.q}
              maxLength={100}
              placeholder={
                en ? "Image title or project" : "Bildetittel eller prosjekt"
              }
              onChange={(event) => change({ q: event.target.value })}
            />
          </label>
          <label>
            {en ? "Project" : "Prosjekt"}
            <select
              value={filters.project}
              onChange={(event) => change({ project: event.target.value })}
            >
              <option value="">
                {en ? "All projects" : "Alle prosjekter"}
              </option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {en ? "Date" : "Dato"}
            <select
              value={filters.days}
              onChange={(event) => change({ days: event.target.value })}
            >
              <option value="">{en ? "Any time" : "Alle datoer"}</option>
              {[7, 30, 90].map((days) => (
                <option key={days} value={days}>
                  {en ? `Last ${days} days` : `Siste ${days} dager`}
                </option>
              ))}
            </select>
          </label>
          <label>
            {en ? "Sort by" : "Sorter etter"}
            <select
              value={filters.sort}
              onChange={(event) => change({ sort: event.target.value })}
            >
              <option value="newest">
                {en ? "Newest first" : "Nyeste først"}
              </option>
              <option value="oldest">
                {en ? "Oldest first" : "Eldste først"}
              </option>
            </select>
          </label>
        </div>
        {active && (
          <button
            className="ms-reset"
            type="button"
            onClick={() => change(defaults)}
          >
            {en ? "Clear filters" : "Tøm filtre"}
          </button>
        )}
      </div>
      <div className="ms-display">
        <span role="status">
          {results
            ? en
              ? `${results.total} ${results.total === 1 ? "image" : "images"}`
              : `${results.total} ${results.total === 1 ? "bilde" : "bilder"}`
            : current?.error
              ? ""
              : en
                ? "Loading images…"
                : "Laster bilder …"}
        </span>
        <div role="group" aria-label={en ? "Display options" : "Visningsvalg"}>
          <button
            type="button"
            aria-pressed={layout === "grid"}
            onClick={() => setLayout("grid")}
          >
            {en ? "Grid" : "Rutenett"}
          </button>
          <button
            type="button"
            aria-pressed={layout === "list"}
            onClick={() => setLayout("list")}
          >
            {en ? "List" : "Liste"}
          </button>
          <button
            type="button"
            disabled={!results?.images.length && !selecting}
            aria-pressed={selecting}
            onClick={() => {
              setSelecting(!selecting);
              remember([]);
            }}
          >
            {selecting ? (en ? "Done" : "Ferdig") : en ? "Select" : "Velg"}
          </button>
        </div>
      </div>
      {selecting && results && results.images.length > 0 && (
        <div className="ms-batch">
          <strong aria-live="polite">
            {selection.length} {en ? "selected" : "valgt"}
          </strong>
          <button
            type="button"
            onClick={() =>
              remember(
                selection.length === results.images.length
                  ? []
                  : results.images,
              )
            }
          >
            {selection.length === results.images.length
              ? en
                ? "Deselect all"
                : "Fjern valg"
              : en
                ? "Select this page"
                : "Velg denne siden"}
          </button>
          {selection.length > 0 && (
            <>
              <button
                type="button"
                disabled={working}
                onClick={() => void favorite(selection, true)}
              >
                {en ? "Add to favorites" : "Legg til i favoritter"}
              </button>
              <button
                type="button"
                disabled={working}
                onClick={() => void favorite(selection, false)}
              >
                {en ? "Remove from favorites" : "Fjern fra favoritter"}
              </button>
              <button type="button" onClick={openDownloads}>
                {en ? "Download selected" : "Last ned valgte"}
              </button>
            </>
          )}
        </div>
      )}
      {feedback && (
        <p role="status" className="ms-message">
          {feedback}
        </p>
      )}
      {!current && (
        <div className="ms-images ms-placeholders" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} />
          ))}
        </div>
      )}
      {current?.error && (
        <div className="ms-empty" role="alert">
          <p>
            {current.error === "signin"
              ? en
                ? "Sign in to see your private images."
                : "Logg inn for å se de private bildene dine."
              : en
                ? "Your image library could not be loaded."
                : "Bildebiblioteket kunne ikke lastes."}
          </p>
          {current.error === "signin" ? (
            <Link
              href={(en ? "/en" : "") + "/login?returnTo=%2Fapp%2Fmy-studio"}
            >
              {en ? "Sign in" : "Logg inn"}
            </Link>
          ) : (
            <button type="button" onClick={() => setRevision((n) => n + 1)}>
              {en ? "Try again" : "Prøv igjen"}
            </button>
          )}
        </div>
      )}
      {results && results.images.length === 0 && (
        <div className="ms-empty">
          <h2>
            {active
              ? en
                ? "No matching images"
                : "Ingen bilder passer"
              : en
                ? "No saved images yet"
                : "Ingen lagrede bilder ennå"}
          </h2>
          {active ? (
            <button type="button" onClick={() => change(defaults)}>
              {en ? "Show all images" : "Vis alle bilder"}
            </button>
          ) : (
            <Link href="/app/files">
              {en ? "Upload a project photo" : "Last opp et prosjektbilde"}
            </Link>
          )}
        </div>
      )}
      {results && results.images.length > 0 && (
        <>
          <ul className={"ms-images ms-" + layout}>
            {results.images.map((image, index) => {
              const selected = selection.some((row) => row.id === image.id);
              const art = (
                <Thumbnail image={image} locale={locale} eager={index < 2} />
              );
              const detail = image.renderId
                ? "/app/renders?" +
                  new URLSearchParams({
                    project: image.projectId,
                    render: image.renderId,
                  })
                : null;
              return (
                <li
                  key={image.id}
                  className="ms-image"
                  data-selected={selected || undefined}
                >
                  {selecting ? (
                    <label className="ms-art ms-select-art">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggle(image)}
                        aria-label={(en ? "Select " : "Velg ") + image.title}
                      />
                      {art}
                    </label>
                  ) : detail ? (
                    <Link
                      className="ms-art"
                      aria-label={image.title}
                      href={detail}
                    >
                      {art}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="ms-art"
                      aria-label={image.title}
                      onClick={() => openPreview(image)}
                    >
                      {art}
                    </button>
                  )}
                  <div className="ms-caption">
                    <div className="ms-meta">
                      <span>{labels[image.kind]}</span>
                      <time dateTime={image.createdAt}>
                        {imageDate(image.createdAt, locale)}
                      </time>
                    </div>
                    <h2>
                      {detail ? (
                        <Link href={detail}>{image.title}</Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openPreview(image)}
                        >
                          {image.title}
                        </button>
                      )}
                    </h2>
                    <Link
                      className="ms-project"
                      href={projectHref(image.projectId)}
                    >
                      {image.projectName}
                    </Link>
                    <div className="ms-actions">
                      <a href={file(image.id) + "?attachment=1"}>
                        {image.kind === "result"
                          ? en
                            ? "Download result"
                            : "Last ned resultat"
                          : en
                            ? "Download original"
                            : "Last ned original"}
                      </a>
                      <button
                        type="button"
                        aria-pressed={image.favorite}
                        aria-label={
                          (en ? "Favorite " : "Favoritt ") + image.title
                        }
                        disabled={working}
                        onClick={() => void favorite([image], !image.favorite)}
                      >
                        <Heart active={image.favorite} />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {results.total > results.pageSize && (
            <nav
              className="ms-pagination"
              aria-label={en ? "Image pages" : "Bildesider"}
            >
              <button
                type="button"
                disabled={filters.page === 1}
                onClick={() => change({ page: filters.page - 1 })}
              >
                {en ? "Previous" : "Forrige"}
              </button>
              <span>
                {filters.page} / {Math.ceil(results.total / results.pageSize)}
              </span>
              <button
                type="button"
                disabled={filters.page * results.pageSize >= results.total}
                onClick={() => change({ page: filters.page + 1 })}
              >
                {en ? "Next" : "Neste"}
              </button>
            </nav>
          )}
        </>
      )}
      <dialog
        className="ms-dialog"
        ref={dialog}
        aria-labelledby="ms-dialog-title"
        onClose={() => {
          setPreview(null);
          setDownloads([]);
        }}
      >
        <div className="ms-dialog-head">
          <h2 id="ms-dialog-title">
            {preview?.title ??
              (en ? "Download selected images" : "Last ned valgte bilder")}
          </h2>
          <button type="button" onClick={() => dialog.current?.close()}>
            {en ? "Close" : "Lukk"}
          </button>
        </div>
        {preview && (
          <>
            <a className="ms-primary" href={file(preview.id) + "?attachment=1"}>
              {en ? "Download original" : "Last ned original"}
            </a>
            <div className="ms-preview">
              <Thumbnail key={preview.id} image={preview} locale={locale} />
            </div>
            <p>
              {preview.projectName} · {imageDate(preview.createdAt, locale)} ·{" "}
              {preview.mimeType.split("/")[1]?.toUpperCase()}
              {preview.width && preview.height
                ? ` · ${preview.width} × ${preview.height} px`
                : ""}
            </p>
          </>
        )}
        {downloads.length > 0 && (
          <>
            <p>
              {en
                ? "Download each stored file in its original format."
                : "Last ned hver lagrede fil i originalformatet."}
            </p>
            <ul>
              {downloads.map((image) => (
                <li key={image.id}>
                  <a href={file(image.id) + "?attachment=1"}>
                    {en ? "Download" : "Last ned"} · {image.title}
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </dialog>
    </section>
  );
}
