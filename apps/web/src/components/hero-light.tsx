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
    let driftTimer = 0, driftX = .22, driftY = .3, nextX = .65, nextY = .39, driftSince = 0;
    const driftPeriod = 16000;
    function ambient(now: number) {
      if (viewport || !visible || document.hidden || !motion.matches || transparency.matches) return;
      if (!pointer.matches || unavailable || !image!.complete || !image!.naturalWidth) return;
      if (!renderer) {
        renderer = createRefraction(canvas!, image!, viewport);
        if (!renderer) { unavailable = true; return; }
        resize();
      }
      if (!driftSince) driftSince = now;
      const elapsed = Math.min(1, (now - driftSince) / driftPeriod);
      if (elapsed === 1) {
        driftX = nextX; driftY = nextY;
        nextX = .16 + Math.random() * .68; nextY = .2 + Math.random() * .55;
        driftSince = now;
      }
      const blend = elapsed * elapsed * (3 - 2 * elapsed);
      renderer.draw((driftX + (nextX - driftX) * blend) * stage!.clientWidth,
        (driftY + (nextY - driftY) * blend) * stage!.clientHeight, .16, (now % 600000) * .00025);
      canvas!.style.opacity = "1";
    }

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
      window.clearInterval(driftTimer);
      if (active && !viewport) {
        light!.style.setProperty("--drift-x",(Math.random()*5-2.5)+"%");
        light!.style.setProperty("--drift-y",(Math.random()*5-2.5)+"%");
        driftTimer = window.setInterval(() => {
          const now=performance.now();
          if (!frame) ambient(now);
          if (Math.floor(now/12000)!==Math.floor((now-100)/12000)) {
            light!.style.setProperty("--drift-x",(Math.random()*5-2.5)+"%");
            light!.style.setProperty("--drift-y",(Math.random()*5-2.5)+"%");
          }
        }, 85);
      }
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
      if (!target && intensity < .01) { stop(); ambient(now); return; }
      renderer?.draw(x, y, viewport ? intensity : Math.max(.16,intensity), (now % 600000) * .0007);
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
      window.clearInterval(driftTimer);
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
