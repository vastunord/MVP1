"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { tools } from "@vastunord/contracts/tools";
import type { Locale } from "@/lib/i18n";
import { workflowThumbnail } from "@/lib/workflow-thumbnail";
import { toolDescription } from "./tool-presentation";

export function HeroWorkflow({locale}: {locale:Locale}) {
  const en = locale === "en";
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPlaying(!preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (!playing || hovered || focused) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setIndex(i => (i + 1) % tools.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [playing, hovered, focused]);
  const tool = tools[index];
  const step = (direction: number) => setIndex(i => (i + direction + tools.length) % tools.length);
  return <aside className="hero-workflow" aria-label={en ? "Featured Studio workflow" : "Utvalgt arbeidsflyt i Studio"}
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}>
    <Link href={tool.route} prefetch={false} className="hero-tool-link">
      <Image unoptimized src={workflowThumbnail(tool.id)} width={82} height={68} alt=""/>
      <span className="hero-tool-text"><strong lang="en">{tool.name}</strong><span>{toolDescription(tool.id, locale)}</span></span>
      <span aria-hidden="true">↗</span>
    </Link>
    <div className="hero-tool-controls">
      <span>Studio <span aria-hidden="true">·</span> {String(index + 1).padStart(2, "0")} / {tools.length}</span>
      <button type="button" aria-label={en ? "Previous workflow" : "Forrige arbeidsflyt"} onClick={() => step(-1)}>‹</button>
      <button type="button" aria-label={playing ? en ? "Pause rotation" : "Pause rotasjonen" : en ? "Start rotation" : "Start rotasjonen"} onClick={() => setPlaying(p => !p)}>{playing ? "Ⅱ" : "▷"}</button>
      <button type="button" aria-label={en ? "Next workflow" : "Neste arbeidsflyt"} onClick={() => step(1)}>›</button>
    </div>
  </aside>;
}
