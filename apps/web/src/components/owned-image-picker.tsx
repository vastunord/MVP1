"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { ImageLibraryPage, LibraryImage } from "@/lib/image-library";
import type { Locale } from "@/lib/i18n";

function ImagePreview({image, en}: {image: LibraryImage; en: boolean}) {
  const [failed, setFailed] = useState(false);
  return failed ? <span>{en ? "Preview unavailable" : "Forhåndsvisning utilgjengelig"}</span> :
    <Image unoptimized src={"/api/assets/" + encodeURIComponent(image.id) + "/download"} width={120} height={80} alt="" onError={() => setFailed(true)} />;
}

export function OwnedImagePicker({locale, selectedId, onSelect}: {locale: Locale; selectedId: string; onSelect: (image: LibraryImage) => void}) {
  const en = locale === "en";
  const [search, setSearch] = useState("");
  const [project, setProject] = useState("");
  const [kind, setKind] = useState("all");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<ImageLibraryPage | null>(null);
  const [completed, setCompleted] = useState<{key: string; status: "ready" | "error"} | null>(null);
  const query = new URLSearchParams({q:search, kind, page:String(page), locale, sort:"newest"});
  if (project) query.set("project", project);
  const searchString = query.toString();
  const requestKey = revision + ":" + searchString;
  const state = completed?.key === requestKey ? completed.status : "loading";

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/account/images?" + searchString, {cache:"no-store", signal:controller.signal});
        if (!response.ok) throw Error("Images unavailable");
        const result = await response.json() as ImageLibraryPage;
        if (!controller.signal.aborted) { setData(result); setCompleted({key:requestKey, status:"ready"}); }
      } catch { if (!controller.signal.aborted) setCompleted({key:requestKey, status:"error"}); }
    }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [requestKey, searchString]);

  return <section aria-label={en ? "Choose a saved image" : "Velg et lagret bilde"} className="owned-image-picker">
    <label>{en ? "Search images" : "Søk i bilder"}<input type="search" value={search} maxLength={100}
      onChange={event => {setSearch(event.target.value); setPage(1);}} /></label>
    <label>{en ? "Project" : "Prosjekt"}<select value={project} onChange={event => {setProject(event.target.value); setPage(1);}}>
      <option value="">{en ? "All projects" : "Alle prosjekter"}</option>
      {data?.projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    <label>{en ? "Image type" : "Bildetype"}<select value={kind} onChange={event => {setKind(event.target.value); setPage(1);}}>
      <option value="all">{en ? "All images" : "Alle bilder"}</option>
      <option value="upload">{en ? "Uploads" : "Opplastinger"}</option>
      <option value="result">{en ? "Generated results" : "Genererte resultater"}</option>
    </select></label>
    {state === "loading" && <p role="status">{en ? "Loading images…" : "Laster bilder …"}</p>}
    {state === "error" && <div role="alert"><p>{en ? "Images could not be loaded." : "Bildene kunne ikke lastes."}</p>
      <button type="button" onClick={() => setRevision(value => value + 1)}>{en ? "Try again" : "Prøv igjen"}</button></div>}
    {state === "ready" && data && <>
      {!data.images.length && <p>{en ? "No matching saved images." : "Ingen lagrede bilder passer."}</p>}
      <div className="owned-image-grid">
        {data.images.map(image => <button type="button" key={image.id} aria-pressed={selectedId === image.id} onClick={() => onSelect(image)}>
          <ImagePreview image={image} en={en} />
          <span>{image.title}</span><small>{image.projectName} · {image.kind === "upload" ? (en ? "Upload" : "Opplasting") : (en ? "Result" : "Resultat")}</small>
        </button>)}
      </div>
      {(page > 1 || data.total > data.pageSize) && <nav aria-label={en ? "Image pages" : "Bildesider"}>
        <button type="button" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>{en ? "Previous" : "Forrige"}</button>
        <span>{en ? "Page" : "Side"} {page}</span>
        <button type="button" disabled={page * data.pageSize >= data.total} onClick={() => setPage(value => value + 1)}>{en ? "Next" : "Neste"}</button>
      </nav>}
    </>}
  </section>;
}
