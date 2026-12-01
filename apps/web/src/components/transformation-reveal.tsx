"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Locale } from "@/lib/i18n";

import type { RevealPair } from "@/lib/signature-pair";
import "./comparison-presentation.css";
export function TransformationReveal({ pair, locale, priority = false }: { pair: RevealPair; locale: Locale; priority?: boolean }) {
  if (pair.presentation === "paired") {
    const en = locale === "en";
    return <div className="comparison-paired">
      <div className="comparison-paired-photos">
        {(["before", "after"] as const).map(side => <figure key={side}>
          <div className="comparison-paired-photo"><Image src={pair[side]} fill sizes="(max-width: 700px) 44vw, 30vw"
            unoptimized alt={side === "before" ? pair.beforeAlt : pair.afterAlt}/></div>
          <figcaption>{side === "before" ? (en ? "Before" : "Før") : (en ? "After · AI concept" : "Etter · KI-konsept")}</figcaption>
        </figure>)}
      </div>
      <p className="comparison-framing">{en ? "The original and concept have different framing. Both photographs are shown in full." : "Originalen og konseptet har ulike utsnitt. Begge bildene vises i sin helhet."}</p>
    </div>;
  }
  return <AlignedReveal pair={pair} locale={locale} priority={priority}/>;
}

function AlignedReveal({ pair, locale, priority }: { pair: RevealPair; locale: Locale; priority: boolean }) {
  const en = locale === "en";
  const stage = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hover, setHover] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [manualPosition, setManualPosition] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const elapsed = useRef(0);
  const complete = progress >= 1;
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReduced(media.matches);
    let inView = false;
    const syncVisibility = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; syncVisibility(); });
    observer.observe(element);
    syncMotion();
    media.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);
    const images = Array.from(element.querySelectorAll("img"));
    const syncImages = () => setReady(images.every(image => image.complete && image.naturalWidth > 0));
    for (const image of images) {
      image.addEventListener("load", syncImages);
      image.addEventListener("error", syncImages);
    }
    syncImages();
    return () => {
      observer.disconnect();
      media.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
      for (const image of images) {
        image.removeEventListener("load", syncImages);
        image.removeEventListener("error", syncImages);
      }
    };
  }, [pair.before, pair.after]);
  useEffect(() => {
    if (!ready || reduced || paused || hover || !visible || complete) return;
    let previous: number | undefined;
    let frame = 0;
    function advance(time: number) {
      if (previous !== undefined) elapsed.current += Math.max(0, time - previous);
      previous = time;
      const p = Math.min(1, Math.max(0, (elapsed.current - 750) / 3200));
      setProgress(p);
      if (p < 1) frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(frame);
  }, [ready, reduced, paused, hover, visible, complete]);
  const p = reduced ? manualPosition ?? 1 : progress;
  // A completely clipped result is invisible to native lazy-image heuristics.
  // Request the pair as soon as its stage is visible, before starting playback.
  const loading = priority || visible || ready ? "eager" : "lazy";
  const style = { "--p": p, "--unrevealed": (100 * (1-p)) + "%", "--original-blur": ((1-p)*7)+"px", "--original-rise": ((1-p)*14)+"px", "--photo-ratio": pair.ratio, "--photo-focus": pair.focus ?? "center" } as CSSProperties;
  return <div className="transformation-reveal" ref={stage} style={style}
    data-revealing={p > 0 && p < 1}
    onPointerEnter={e => { if (e.pointerType === "mouse") setHover(true); }} onPointerLeave={() => setHover(false)}>
    <div className="reveal-panes">
      <figure className="reveal-original"><div className="reveal-photo"><Image src={pair.before} alt={pair.beforeAlt} fill sizes="(max-width:600px) 58vw, 19vw" unoptimized loading={loading} fetchPriority={priority ? "high" : "auto"}/></div>
        <figcaption>{en ? "Before" : "Før"}</figcaption></figure>
      <figure className="reveal-concept"><div className="reveal-photo">
        <Image src={pair.before} alt="" fill sizes="(max-width:600px) 90vw, 44vw" unoptimized loading={loading} fetchPriority={priority ? "high" : "auto"}/>
        <Image className="reveal-result" src={pair.after} alt={pair.afterAlt} fill sizes="(max-width:600px) 90vw, 44vw" unoptimized loading={loading} fetchPriority={priority ? "high" : "auto"}/>
        <span aria-hidden="true" className="reveal-edge"/>
      </div><figcaption>{en ? "After · AI concept" : "Etter · KI-konsept"}</figcaption></figure>
    </div>
    <div className="reveal-playback">
      {!reduced && <button type="button" aria-label={complete ? en ? "Replay" : "Spill igjen" : paused ? en ? "Play" : "Spill av" : "Pause"} disabled={!ready} onClick={() => { if (complete) { elapsed.current=0; setProgress(0); setHover(false); setPaused(false); } else { setPaused(!paused); setHover(false); } }}>
        <span aria-hidden="true">{complete ? "↻" : paused ? "▷" : "Ⅱ"}</span>
      </button>}
      <input type="range" aria-label={en ? "Compare original and concept" : "Sammenlign original og konsept"} min={0} max={100} step={1} value={Math.round(100*p)}
        onChange={event => { const next=event.currentTarget.valueAsNumber/100; setManualPosition(next); setPaused(true); elapsed.current=750+next*3200; setProgress(next); }}/>
    </div>
  </div>;
}
