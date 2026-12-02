"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

type PendingNavigation = { done: () => void; transition: ViewTransition };
let pending: PendingNavigation | undefined;

export function transitionToPage(navigate: () => void) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    navigate();
    return;
  }
  pending?.transition.skipTransition();
  pending?.done();
  let complete: () => void = () => {};
  const transition = document.startViewTransition(() => new Promise<void>(resolve => {
    complete = resolve;
    navigate();
  }));
  const timeout = window.setTimeout(() => {
    transition.skipTransition();
    complete();
  }, 700);
  const current = { done: () => complete(), transition };
  pending = current;
  void transition.finished.catch(() => {}).finally(() => {
    window.clearTimeout(timeout);
    if (pending === current) pending = undefined;
  });
}

export function PageArrival() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  useLayoutEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    if (pending) {
      pending.done();
      return;
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = document.querySelector("main")?.animate(
      [{ opacity: .88, filter: "blur(1.6px)" }, { opacity: 1, filter: "none" }],
      { duration: 360, easing: "cubic-bezier(.23,1,.32,1)" },
    );
    return () => animation?.cancel();
  }, [pathname]);
  return null;
}
