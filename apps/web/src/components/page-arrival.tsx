"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export function PageArrival() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const main = document.querySelector<HTMLElement>("main");
    const animation = main?.animate(
      [{ opacity: .58, filter: "blur(2px)", transform: "scale(.996)" }, { opacity: 1, filter: "none", transform: "none" }],
      { duration: 340, easing: "cubic-bezier(.23,1,.32,1)" },
    );
    const finish = () => animation?.finish();
    main?.addEventListener("focusin", finish, { once: true });
    return () => {
      main?.removeEventListener("focusin", finish);
      animation?.cancel();
    };
  }, [pathname]);
  return null;
}
