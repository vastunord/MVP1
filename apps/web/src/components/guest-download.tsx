"use client";

import { useEffect, useRef, useState } from "react";
import { StudioBook } from "./studio-book";
import { ResultViewer, studioReworkUrl, type RenderDisplayData } from "./render-result-viewer";

type Item = RenderDisplayData & {
  index: number;
  hasInput?: boolean;
  canRework?: boolean;
};

type Gallery = { items: Item[]; collection: string; selected: number; book: boolean; downloadBook: boolean };

function galleryImage(action: "preview" | "download" | "input", collection: string, index: number, thumbnail = false) {
  return "/api/studio/session-results?" + new URLSearchParams({
    action, collection, index: String(index), ...(thumbnail ? { size: "thumb" } : {}),
  });
}

async function session(action: { action: "list" } | { action: "exchange"; token: string }, signal: AbortSignal) {
  const response = await fetch("/api/studio/session-results", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    referrerPolicy: "no-referrer",
    body: JSON.stringify(action),
    signal,
  });
  if (!response.ok) throw Error("Unavailable");
  const data: { items: Item[]; collection: string } = await response.json();
  if (!Array.isArray(data.items) || !data.items.length || typeof data.collection !== "string") throw Error("Unavailable");
  return data;
}

async function historicResult(token: string, signal?: AbortSignal) {
  const response = await fetch("/api/guest/studio?action=receipt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!response.ok || response.headers.get("content-type") !== "image/webp") throw Error("Unavailable");
  return URL.createObjectURL(await response.blob());
}

export function GuestDownload({ en }: { en: boolean }) {
  const token = useRef("");
  const legacyDownload = useRef<AbortController>(null);
  const [gallery, setGallery] = useState<Gallery | null>(null);
  const [legacy, setLegacy] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<"loading" | "started" | "failed">();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (location.hash) {
      token.current = location.hash.slice(1);
      history.replaceState(null, "", location.pathname + location.search);
    }
    const abort = new AbortController();
    let legacyUrl: string | undefined;
    const open = async () => {
      try {
        if (/^[\w-]{43}$/.test(token.current)) {
          // Historical single-image links remain marked-only.
          const url = await historicResult(token.current, abort.signal);
          if (abort.signal.aborted) URL.revokeObjectURL(url);
          else {
            legacyUrl = url;
            setLegacy(url);
          }
          return;
        }
        const data = await session(token.current ? { action: "exchange", token: token.current } : { action: "list" }, abort.signal);
        if (abort.signal.aborted) return;
        const params = new URLSearchParams(location.search);
        const index = params.get("image");
        const selected = data.items.find(item => String(item.index) === index)?.index ?? data.items[0].index;
        token.current = "";
        setGallery({ ...data, selected, book:params.get("book")==="1", downloadBook:params.get("download")==="book" });
      } catch {
        if (!abort.signal.aborted) setFailed(true);
      }
    };
    const start = window.setTimeout(() => { void open(); }, 0);
    return () => {
      window.clearTimeout(start);
      abort.abort();
      legacyDownload.current?.abort();
      if (legacyUrl) URL.revokeObjectURL(legacyUrl);
    };
  }, [retry]);

  async function downloadLegacy() {
    if (legacyDownload.current) return;
    const request = new AbortController();
    legacyDownload.current = request;
    setDownloadStatus("loading");
    try {
      const url = await historicResult(token.current, request.signal);
      if (request.signal.aborted) {
        URL.revokeObjectURL(url);
        return;
      }
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "VastuNord-Studio.webp";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      setDownloadStatus("started");
    } catch {
      if (!request.signal.aborted) setDownloadStatus("failed");
    } finally {
      if (legacyDownload.current === request) legacyDownload.current = null;
    }
  }

  if (legacy) return <>
    <ResultViewer en={en} item={{ previewUrl: legacy }} onDownload={() => void downloadLegacy()} />
    {downloadStatus && <p role="status">{downloadStatus === "loading"
      ? (en ? "Preparing your download…" : "Klargjør nedlastingen …")
      : downloadStatus === "started"
        ? (en ? "Download requested." : "Nedlasting forespurt.")
        : (en ? "The file is no longer available." : "Filen er ikke lenger tilgjengelig.")}</p>}
  </>;

  if (!gallery) return failed ? <div className="vn-result-output" role="status">
    <p>{en
      ? "This private result could not be opened. The link may have expired, been revoked, or the image may have been removed."
      : "Det private resultatet kunne ikke åpnes. Lenken kan ha utløpt, blitt trukket tilbake eller bildet kan være fjernet."}</p>
    <button className="vn-result-action" type="button" onClick={() => { setFailed(false); setRetry(value => value + 1); }}>
      {en ? "Try again" : "Prøv igjen"}
    </button>
  </div> : <p role="status">{en ? "Opening your results…" : "Åpner resultatene dine …"}</p>;

  const bookHref="/api/studio/session-results?"+new URLSearchParams({action:"book",collection:gallery.collection,lang:en?"en":"nb"});
  function resultItem(item:Item, collection:string) {
    return {...item,previewUrl:galleryImage("preview",collection,item.index),
      downloadUrl:galleryImage("download",collection,item.index),
      inputUrl:item.hasInput?galleryImage("input",collection,item.index):undefined,
      reworkUrl:item.canRework && item.renderId?studioReworkUrl(en,item.renderId):undefined};
  }
  if (gallery.book) return <>
    {gallery.downloadBook && <p><a className="vn-result-action" download href={bookHref}>{en?"Save your HTML catalogue":"Lagre HTML-katalogen"}</a></p>}
    <StudioBook en={en} download={bookHref} cover={galleryImage("preview",gallery.collection,gallery.items[0].index)}
      concepts={gallery.items.map(item=>({index:item.index,thumbnail:galleryImage("preview",gallery.collection,item.index,true),
        content:<ResultViewer en={en} compact item={resultItem(item,gallery.collection)}/>}))}/>
  </>;
  const item = gallery.items.find(value => value.index === gallery.selected) ?? gallery.items[0];
  function select(index: number) {
    setGallery(current => current && ({ ...current, selected: index }));
    const url = new URL(location.href);
    url.searchParams.set("image", String(index));
    history.replaceState(null, "", url.pathname + url.search);
  }
  return (
      <ResultViewer en={en} item={resultItem(item,gallery.collection)} picker={gallery.items.length > 1 && <div className="vn-result-picker" role="group" aria-label={en ? "Choose a render" : "Velg et bilde"}>
        {gallery.items.map(choice => <button key={choice.index} type="button" aria-pressed={item.index === choice.index}
          aria-label={(en ? "Image " : "Bilde ") + (choice.index + 1)} onClick={() => select(choice.index)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- private thumbnail is served only to the scoped browser */}
          <img src={galleryImage("preview", gallery.collection, choice.index, true)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
          <span>{choice.index + 1}</span>
        </button>)}
      </div>} />
  );
}
