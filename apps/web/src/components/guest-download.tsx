"use client";
import { useEffect, useRef, useState } from "react";
export function GuestDownload({en}:{en:boolean}){
  const token=useRef("");
  const [state,setState]=useState<"ready"|"busy"|"done"|"failed">("ready");
  useEffect(()=>{if(location.hash){token.current=location.hash.slice(1);history.replaceState(null,"",location.pathname+location.search);}},[]);
  async function save(){
    if(state==="busy")return;
    setState("busy");
    try {
      const r=await fetch("/api/guest/studio?action=receipt",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({token:token.current}),cache:"no-store"});
      if(!r.ok || r.headers.get("content-type")!=="image/webp")throw Error();
      const src=URL.createObjectURL(await r.blob());const a=document.createElement("a");
      a.href=src;a.download="Vastu-Nord-Studio.webp";a.click();window.setTimeout(()=>URL.revokeObjectURL(src),10000);setState("done");
    } catch {setState("failed");}
  }
  return <><button type="button" className="button" disabled={state==="busy"} onClick={save}>{en?"Download private result":"Last ned privat resultat"}</button>
    <p role="status">{state==="failed"?(en?"Open the original link from your email. The link expires after 24 hours.":"Åpne den opprinnelige lenken i e-posten. Lenken utløper etter 24 timer."):state==="done"?(en?"Your download has started.":"Nedlastingen har startet."):""}</p></>;
}
