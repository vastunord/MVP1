"use client";

import Image from "next/image";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import "./photo-viewer.css";

const zoomLevels = [1, 1.5, 2, 3, 4];

export function PhotoViewer({ dialog, en, src, title, alt = title, caption }: {
  dialog: RefObject<HTMLDialogElement | null>;
  en: boolean;
  src: string;
  title: string;
  alt?: string;
  caption?: ReactNode;
}) {
  const heading = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const anchor = useRef({ x: .5, y: .5 });
  const [level, setLevel] = useState(0);
  const [ratio, setRatio] = useState(1.5);
  const zoom = zoomLevels[level];

  function changeZoom(next: number) {
    const frame = viewport.current;
    const photo = image.current;
    if (!frame || !photo || next === level || next < 0 || next >= zoomLevels.length) return;
    const box = frame.getBoundingClientRect();
    const bounds = photo.getBoundingClientRect();
    if (bounds.width && bounds.height) {
      anchor.current = {
        x: (box.left + box.width / 2 - bounds.left) / bounds.width,
        y: (box.top + box.height / 2 - bounds.top) / bounds.height,
      };
    }
    setLevel(next);
  }

  useLayoutEffect(() => {
    const frame = viewport.current;
    const photo = image.current;
    if (!frame || !photo) return;
    if (level === 0) {
      frame.scrollTo(0, 0);
      anchor.current = { x: .5, y: .5 };
      return;
    }
    const box = frame.getBoundingClientRect();
    const bounds = photo.getBoundingClientRect();
    frame.scrollBy(
      bounds.left - box.left + bounds.width * anchor.current.x - frame.clientWidth / 2,
      bounds.top - box.top + bounds.height * anchor.current.y - frame.clientHeight / 2,
    );
  }, [level]);

  return <dialog className="vn-scene-dialog" ref={dialog} aria-labelledby={heading} onClose={() => setLevel(0)}>
    <header className="vn-viewer-heading">
      <div>
        <h2 id={heading}>{title}</h2>
        {caption && <div className="vn-viewer-caption">{caption}</div>}
      </div>
      <button type="button" onClick={() => dialog.current?.close()} aria-label={en ? "Close preview" : "Lukk forhåndsvisning"}>
        <span aria-hidden="true">×</span>
      </button>
    </header>
    <div className="vn-viewer-stage">
      <div className="vn-dialog-photo" ref={viewport} data-zoomed={level > 0}
        tabIndex={level > 0 ? 0 : undefined}
        role="region" aria-label={en ? "Image preview" : "Bildeforhåndsvisning"}>
        <Image ref={image} src={src} alt={alt} unoptimized width={1100} height={733}
          style={{ "--photo-ratio": ratio, "--photo-zoom": zoom } as CSSProperties}
          onLoad={event => {
            const photo = event.currentTarget;
            if (photo.naturalHeight) setRatio(photo.naturalWidth / photo.naturalHeight);
          }}/>
      </div>
    </div>
    <div className="vn-viewer-controls" role="group" aria-label={en ? "Image zoom" : "Bildezoom"}>
      <button type="button" aria-disabled={level === 0} onClick={() => changeZoom(level - 1)}
        aria-label={en ? "Zoom out" : "Zoom ut"} title={en ? "Zoom out" : "Zoom ut"}>−</button>
      <button type="button" onClick={() => changeZoom(0)} aria-disabled={level === 0}>
        {en ? "Fit image" : "Tilpass bildet"}
      </button>
      <button type="button" aria-disabled={level === zoomLevels.length - 1} onClick={() => changeZoom(level + 1)}
        aria-label={en ? "Zoom in" : "Zoom inn"} title={en ? "Zoom in" : "Zoom inn"}>+</button>
      <output aria-label={en ? "Zoom level" : "Zoomnivå"}>{zoom * 100}%</output>
    </div>
  </dialog>;
}

export function FullPhoto({ en, name, title, alt = title }: { en: boolean; name: string; title: string; alt?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const src = "/reference/" + name + ".webp";
  return <>
    <button className="vn-full-photo" type="button" aria-haspopup="dialog"
      aria-label={en ? "View full image" : "Vis hele bildet"} onClick={() => dialog.current?.showModal()}>
      <Image src={src} alt={alt} width={1100} height={733} unoptimized/>
      <span aria-hidden="true">⤢</span>
    </button>
    <PhotoViewer dialog={dialog} en={en} src={src} title={title} alt={alt}/>
  </>;
}
