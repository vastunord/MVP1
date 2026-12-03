"use client";

import { useEffect, useRef } from "react";
import { createRefraction } from "./hero-refraction";

const IDLE_FRAME_MS = 1000 / 12;
const POINTER_FRAME_MS = 1000 / 24;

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
    let visible = false, unavailable = false, frame = 0, timer = 0, last = 0;
    let lastMove = -Infinity, clock = 0, width = stage.clientWidth, height = stage.clientHeight;
    let x = width / 2, y = height / 2, targetX = x, targetY = y, intensity = 0;
    let renderer: ReturnType<typeof createRefraction> = null;

    function eligible() {
      return visible && !document.hidden && motion.matches && !transparency.matches;
    }
    function stop() {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      frame = timer = last = 0;
      intensity = 0;
      canvas!.style.opacity = "0";
    }
    function release() {
      stop();
      renderer?.dispose();
      renderer = null;
      // Release the drawing surface when motion is opted out or the host unmounts.
      canvas!.width = canvas!.height = 1;
    }
    function resize() {
      width = stage!.clientWidth;
      height = stage!.clientHeight;
      if (renderer) renderer.resize(width, height);
    }
    function prepare() {
      if (unavailable || !image!.complete || !image!.naturalWidth) return false;
      if (!renderer) {
        renderer = createRefraction(canvas!, image!, viewport);
        if (!renderer) { unavailable = true; return false; }
        resize();
      }
      return true;
    }
    function schedule(delay = 0) {
      if (frame || timer) return;
      if (delay > 0) {
        timer = window.setTimeout(() => {
          timer = 0;
          frame = requestAnimationFrame(draw);
        }, delay);
      } else frame = requestAnimationFrame(draw);
    }
    function draw(now: number) {
      frame = 0;
      if (!eligible() || !pointer.matches || !prepare()) { stop(); return; }
      const dt = last ? Math.max(0, Math.min(140, now - last)) : IDLE_FRAME_MS;
      last = now;
      clock += dt / 1000;
      const follow = 1 - Math.exp(-dt / 160);
      x += (targetX - x) * follow;
      y += (targetY - y) * follow;
      const target = now - lastMove < 180 ? .62 : 0;
      intensity += (target - intensity) * (1 - Math.exp(-dt / (target ? 200 : 1100)));
      if (viewport && !target && intensity < .005) { stop(); return; }

      // Continuous, slow orbital drift. Pointer energy blends into this same pass
      // and returns smoothly; it never starts a second interval or GPU context.
      const driftX = width * (.5 + .24 * Math.sin(clock * .075));
      const driftY = height * (.46 + .16 * Math.sin(clock * .053 + 1.1));
      const blend = viewport ? 1 : Math.min(1, intensity / .62);
      renderer!.draw(
        driftX + (x - driftX) * blend,
        driftY + (y - driftY) * blend,
        viewport ? intensity : .2 + intensity * .6,
        clock * .72,
      );
      canvas!.style.opacity = "1";
      const interval = target || intensity > .08 ? POINTER_FRAME_MS : IDLE_FRAME_MS;
      schedule(Math.max(0, interval - (performance.now() - now)));
    }
    function sync() {
      const active = eligible();
      light!.dataset.moving = String(active);
      if (!active) {
        stop();
        if (!motion.matches || transparency.matches) release();
        return;
      }
      // On touch/coarse-pointer devices the existing CSS daylight layer moves
      // without loading a GPU texture or waking a JavaScript animation loop.
      if (!pointer.matches) { release(); return; }
      if (!viewport || performance.now() - lastMove < 180) schedule();
    }
    function invalidate() {
      release();
      unavailable = false;
      sync();
    }
    function move(event: PointerEvent) {
      if (unavailable || !eligible() || !pointer.matches || event.pointerType === "touch") return;
      if (viewport && !image!.hasAttribute("src")) image!.src = "/media/signature/living-room-900.webp";
      const rect = stage!.getBoundingClientRect();
      targetX = event.clientX - rect.left;
      targetY = event.clientY - rect.top;
      lastMove = performance.now();
      schedule();
    }
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    const bounds = new ResizeObserver(resize);
    visibility.observe(stage);
    bounds.observe(stage);
    function lost(event: Event) {
      event.preventDefault();
      stop();
      unavailable = true;
      renderer = null;
    }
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
      release();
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
