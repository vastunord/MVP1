"use client";

import { useEffect, useRef, useState } from "react";
import { homeComparisons, localizeComparison } from "@/lib/home-comparisons";
import type { Locale } from "@/lib/i18n";
import { TransformationReveal } from "./transformation-reveal";

export function HomeComparisonRotation({ locale, automatic = true }: { locale: Locale; automatic?: boolean }) {
  const en = locale === "en";
  const container = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(!automatic);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReduced(motion.matches);
    let intersecting = false;
    const syncVisibility = () => setVisible(intersecting && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { intersecting = entry.isIntersecting; syncVisibility(); });
    observer.observe(element);
    updateMotion();
    motion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);
  const rotating = automatic && !paused && !hovered && !focused && reduced === false && visible;
  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => setIndex(current => (current + 1) % homeComparisons.length), 12000);
    return () => window.clearInterval(timer);
  }, [rotating]);
  const move = (step: number) => {
    setPaused(true);
    setIndex(current => (current + step + homeComparisons.length) % homeComparisons.length);
  };
  const item = homeComparisons[index];
  return <section className="comparison-rotation" ref={container} aria-roledescription={en ? "carousel" : "karusell"} aria-label={en ? "Room and building comparisons" : "Sammenlign rom og bygg"}
    onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }} onPointerLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className="comparison-rotation-stage">
      <TransformationReveal key={item.id} locale={locale} pair={localizeComparison(item, en)} />
    </div>
    <div className="comparison-rotation-footer">
      <div aria-live={rotating ? "off" : "polite"} aria-atomic="true">
        <span>{index + 1} / {homeComparisons.length}</span>
        <strong>{item.title[en ? 1 : 0]}</strong>
      </div>
      <div className="comparison-rotation-controls">
        <button type="button" disabled={reduced === null} aria-label={en ? "Previous comparison" : "Forrige sammenligning"} onClick={() => move(-1)}>←</button>
        {automatic && reduced === false && <button type="button" aria-label={paused
          ? en ? "Resume rotating comparisons" : "Fortsett bildeveksling"
          : en ? "Pause rotating comparisons" : "Sett bildeveksling på pause"} onClick={() => setPaused(value => !value)}>{paused ? "▷" : "Ⅱ"}</button>}
        <button type="button" disabled={reduced === null} aria-label={en ? "Next comparison" : "Neste sammenligning"} onClick={() => move(1)}>→</button>
      </div>
    </div>
  </section>;
}
