"use client";

import { usePathname } from "next/navigation";
import { HeroLight } from "./hero-light";

export function AmbientBackground() {
  const path = usePathname().replace(/^\/en(?=\/|$)/, "") || "/";
  if (path === "/" || path.startsWith("/admin")) return null;
  const strength = path === "/contact" ? 0.6 : path.startsWith("/app") ? 0.8 : 0.4;
  return (
    <div className="ambient-background" data-scene={path === "/contact" ? "contact" : undefined} style={{opacity: strength}} aria-hidden="true">
      <HeroLight viewport/>
    </div>
  );
}
