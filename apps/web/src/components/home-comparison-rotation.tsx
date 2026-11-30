"use client";

import { useEffect, useState } from "react";
import { homeComparisons } from "@/lib/home-comparisons";
import type { Locale } from "@/lib/i18n";
import { TransformationReveal } from "./transformation-reveal";

export function HomeComparisonRotation({ locale }: { locale: Locale }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const language = locale === "en" ? 1 : 0;
  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex(current => (current + 1) % homeComparisons.length), 12000);
    return () => window.clearInterval(timer);
  }, [paused]);
  const item = homeComparisons[index];
  return <div onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}
    onFocus={() => setPaused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
    <TransformationReveal key={item.id} locale={locale} pair={{
      before:item.before, after:item.after, ratio:item.aspectRatio,
      beforeAlt:item.beforeAlt[language], afterAlt:item.afterAlt[language],
    }} />
    <p aria-live="off">{item.title[language]}</p>
  </div>;
}
