"use client";

import { useEffect, useRef } from "react";
import { createRefraction } from "./hero-refraction";

export function HeroLight({ viewport = false }: { viewport?: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const light = layer.current;
    const stage = light?.parentElement;
    const canvas = light?.querySelector("canvas");
    const image = viewport ? new window.Image() : stage?.querySelector<HTMLImageElement>("picture img");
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
      const active = visible && !document.hidden && motion.matches && !transparency.matches;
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
      const target = now - lastMove < 115 ? 1 : 0;
      intensity += (target - intensity) * (1 - Math.exp(-dt / (target ? 85 : 410)));
      if (!target && intensity < .01) { stop(); return; }
      renderer?.draw(x, y, intensity, (now % 600000) * .0007);
      canvas!.style.opacity = "1";
      frame = requestAnimationFrame(draw);
    }
    function move(event: PointerEvent) {
      if (unavailable || light!.dataset.moving !== "true" || !pointer.matches || event.pointerType === "touch") return;
      if (viewport && !image!.hasAttribute("src")) image!.src = "/media/signature/living-room-900.webp";
      if (!image!.complete || !image!.naturalWidth) return;
      if (!renderer) {
        renderer = createRefraction(canvas!, image!, viewport);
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
    const pointerTarget = viewport ? document : stage;
    pointerTarget.addEventListener("pointermove", move as EventListener, { passive: true });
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
      document.removeEventListener("visibilitychange", sync);
      pointerTarget.removeEventListener("pointermove", move as EventListener);
    };
  }, [viewport]);

  return <div ref={layer} className="hero-light" aria-hidden="true"><canvas /></div>;
}
