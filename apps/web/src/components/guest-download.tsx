"use client";
import { useEffect, useRef, useState } from "react";
import { findTool } from "@vastunord/contracts/tools";

type Item = { index: number; tool: string; width?:number; height?:number; expiresAt?:string; createdAt?:string };
export function GuestDownload({ en }: { en: boolean }) {
  const token = useRef("");
  const collection = useRef("");
  const [preview,setPreview] = useState<{url:string;index:number}|null>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); },[preview]);
  const format = new Intl.DateTimeFormat(en ? "en-GB" : "nb-NO",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Oslo"});
  const [items, setItems] = useState<Item[]>([]);
  const [state, setState] = useState<
    "loading" | "ready" | "busy" | "done" | "failed"
  >("loading");
  useEffect(() => {
    if (location.hash) {
      token.current = location.hash.slice(1);
      history.replaceState(null, "", location.pathname + location.search);
    }
    const abort = new AbortController();
    if (token.current.startsWith("s_") || !token.current) {
      void fetch("/api/studio/session-results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(token.current ? { action: "exchange", token: token.current } : { action:"list" }),
        signal: abort.signal,
      })
        .then(async (response) => {
          if (!response.ok) throw Error();
          const data = await response.json();
          if (!Array.isArray(data.items) || !data.items.length) throw Error();
          if (!abort.signal.aborted) {
            collection.current = data.collection;
            token.current = "";
            setItems(data.items);
            setState("ready");
          }
        })
        .catch(() => {
          if (!abort.signal.aborted) setState("failed");
        });
    } else if (/^[\w-]{43}$/.test(token.current)) {
      // Single-image email links issued before session delivery remain usable.
      setItems([{ index: 0, tool: "" }]);
      setState("ready");
    } else setState("failed");
    return () => abort.abort();
  }, []);

  async function openImage(index: number, previewOnly=false) {
    if (state === "busy") return;
    setState("busy");
    try {
      const session = !token.current || token.current.startsWith("s_");
      const response = await fetch(
        session
          ? "/api/studio/session-results"
          : "/api/guest/studio?action=receipt",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "download",
            token: token.current || undefined,
            collection: collection.current || undefined,
            index,
          }),
          cache: "no-store",
        },
      );
      if (!response.ok || response.headers.get("content-type") !== "image/webp")
        throw Error();
      const url = URL.createObjectURL(await response.blob());
      if (previewOnly) {
        setPreview({url,index});
        setState("ready");
        return;
      }
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "Vastu-Nord-Studio-" + (index + 1) + ".webp";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      setState("done");
    } catch {
      setState("failed");
    }
  }
  return (
    <>
      <ul>
        {items.map((item) => (
          <li key={item.index}>
            {item.width && item.height && <p>{item.width} × {item.height} px</p>}
            {item.createdAt && <p>{en ? "Created" : "Opprettet"} {format.format(new Date(item.createdAt))} (Oslo)</p>}
            {item.expiresAt && <p>{en ? "Private image expires" : "Privat bilde utløper"} {format.format(new Date(item.expiresAt))} (Oslo)</p>}
            <button type="button" disabled={state==="busy"} onClick={() => void openImage(item.index,true)}>{en ? "View image" : "Vis bilde"} {item.index+1}</button>
            <button
              type="button"
              className="button"
              disabled={state === "busy"}
              onClick={() => void openImage(item.index)}
            >
              {en ? "Download full-resolution image" : "Last ned bilde i full oppløsning"}
              {items.length > 1 ? " " + (item.index + 1) : ""}
              {item.tool
                ? " · " + (findTool(item.tool)?.name || item.tool)
                : ""}
            </button>
          </li>
        ))}
      </ul>
      {preview && <figure>
        {/* eslint-disable-next-line @next/next/no-img-element -- this URL represents authorized private bytes in this browser only. */}
        <img src={preview.url} alt={(en ? "Private Studio result " : "Privat Studio-resultat ") + (preview.index+1)} style={{maxWidth:"100%",height:"auto"}}/>
        <figcaption>{en ? "AI design concept for private exploration." : "KI-designkonsept for privat utforsking."}</figcaption>
        <button type="button" onClick={() => setPreview(null)}>{en ? "Close image" : "Lukk bildet"}</button>
      </figure>}
      <p role="status">
        {state === "loading"
          ? en
            ? "Opening your results…"
            : "Åpner resultatene dine …"
          : state === "failed"
            ? en
              ? "Open the original link from your email. Images may have expired or been removed."
              : "Åpne den opprinnelige lenken i e-posten. Bildene kan ha utløpt eller blitt fjernet."
            : state === "done"
              ? en
                ? "Your download has started."
                : "Nedlastingen har startet."
              : ""}
      </p>
    </>
  );
}
