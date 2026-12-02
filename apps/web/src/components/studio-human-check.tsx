"use client";
import { useEffect, useRef } from "react";

type Widget = {
  render(element: HTMLElement, options: Record<string,unknown>): string;
  remove(id: string): void;
};
declare global { interface Window { turnstile?: Widget } }

export function StudioHumanCheck({ sitekey, binding, en, onToken, action = "studio_email" }: {
  sitekey:string; binding:string; en:boolean; action?:string; onToken:(value:string)=>void;
}) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let widget: string | undefined;
    let script: HTMLScriptElement | undefined;
    function render() {
      if (window.turnstile && container.current) {
        widget = window.turnstile.render(container.current,{sitekey,cData:binding,action,
          language:en ? "en" : "nb",size:"flexible",callback:onToken,
          "expired-callback":() => onToken(""),"error-callback":() => onToken("")});
      }
    }
    if (window.turnstile) render();
    else {
      script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = render;
      script.onerror = () => onToken("");
      document.head.appendChild(script);
    }
    return () => {
      if (widget !== undefined) window.turnstile?.remove(widget);
      if (script) { script.onload = null; script.onerror = null; script.remove(); }
    };
  },[action,binding,en,onToken,sitekey]);
  return <div ref={container} aria-label={en ? "Human verification" : "Menneskelig bekreftelse"}/>;
}
