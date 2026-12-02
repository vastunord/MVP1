"use client";

import { useEffect, useRef, useState } from "react";
import { createRefraction } from "./hero-refraction";

export function HeroLight({ en }: { en: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  const motionPaused = useRef(false);
  const syncMotion = useRef<(() => void) | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const light = layer.current;
    const stage = light?.parentElement;
    const canvas = light?.querySelector("canvas");
    const image = stage?.querySelector<HTMLImageElement>("picture img");
    if (!light || !stage || !canvas || !(image instanceof HTMLImageElement)) return;
    const motion = matchMedia("(prefers-reduced-motion: no-preference) and (forced-colors: none)");
    const transparency = matchMedia("(prefers-reduced-transparency: reduce)");
    const pointer = matchMedia("(any-hover: hover) and (any-pointer: fine)");
    let visible = false, unavailable = false, frame = 0, last = 0, lastMove = 0;
    let x = 0, y = 0, targetX = 0, targetY = 0, intensity = 0;
    let renderer: ReturnType<typeof createRefraction> = null;

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      intensity = 0;
      canvas!.style.opacity = "0";
    }
    function sync() {
      const active = visible && !document.hidden && motion.matches && !transparency.matches && !motionPaused.current;
      light!.dataset.moving = String(active);
      if (!active || !pointer.matches) stop();
    }
    function resize() {
      if (renderer) renderer.resize(stage!.clientWidth, stage!.clientHeight);
    }
    function invalidate() {
      stop();
      renderer?.dispose();
      renderer = null;
      unavailable = false;
    }
    function draw(now: number) {
      const dt = Math.max(0, Math.min(64, now - last));
      last = now;
      const follow = 1 - Math.exp(-dt / 72);
      x += (targetX - x) * follow;
      y += (targetY - y) * follow;
      const target = now - lastMove < 90 ? 1 : 0;
      intensity += (target - intensity) * (1 - Math.exp(-dt / (target ? 100 : 310)));
      if (!target && intensity < .01) { stop(); return; }
      renderer?.draw(x, y, intensity, (now % 600000) * .0007);
      canvas!.style.opacity = "1";
      frame = requestAnimationFrame(draw);
    }
    function move(event: PointerEvent) {
      if (unavailable || light!.dataset.moving !== "true" || !pointer.matches || event.pointerType === "touch" ||
          !image!.complete || !image!.naturalWidth) return;
      if (!renderer) {
        renderer = createRefraction(canvas!, image!);
        if (!renderer) { unavailable = true; return; }
        resize();
      }
      const rect = stage!.getBoundingClientRect();
      targetX = event.clientX - rect.left;
      targetY = event.clientY - rect.top;
      lastMove = performance.now();
      if (!frame) {
        x = targetX; y = targetY; last = lastMove;
        frame = requestAnimationFrame(draw);
      }
    }
    syncMotion.current = sync;
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    const bounds = new ResizeObserver(resize);
    visibility.observe(stage);
    bounds.observe(stage);
    function lost(event: Event) { event.preventDefault(); stop(); unavailable = true; renderer = null; }
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", invalidate);
    image.addEventListener("load", invalidate);
    motion.addEventListener("change", sync);
    pointer.addEventListener("change", sync);
    transparency.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    stage.addEventListener("pointermove", move, { passive: true });
    return () => {
      stop();
      renderer?.dispose();
      bounds.disconnect();
      visibility.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", invalidate);
      image.removeEventListener("load", invalidate);
      motion.removeEventListener("change", sync);
      pointer.removeEventListener("change", sync);
      transparency.removeEventListener("change", sync);
      syncMotion.current = null;
      document.removeEventListener("visibilitychange", sync);
      stage.removeEventListener("pointermove", move);
    };
  }, []);

  const label = en ? "Pause photo motion" : "Sett bildebevegelsen på pause";
  return <>
    <div ref={layer} className="hero-light" aria-hidden="true"><canvas /></div>
    <button type="button" aria-label={label} aria-pressed={paused} title={label} className="hero-light-toggle"
      onClick={() => {
        motionPaused.current = !motionPaused.current;
        setPaused(motionPaused.current);
        syncMotion.current?.();
      }}><span aria-hidden="true">{paused ? "▷" : "Ⅱ"}</span></button>
  </>;
}
