"use client";
import { useState } from "react";

export function StudioDispatchControl({en,initial}:{en:boolean;initial:boolean}) {
  const [paused,setPaused]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const [rights,setRights]=useState<"idle"|"success"|"failed">("idle");
  return <div>
    <button type="button" disabled={busy} onClick={async()=>{
      setBusy(true);setError(false);
      try {
        const response=await fetch("/api/admin/studio-control",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({paused:!paused})});
        if (!response.ok) throw Error();
        setPaused((await response.json()).paused===true);
      } catch {setError(true);}
      finally {setBusy(false);}
    }}>{paused ? (en?"Resume configured guest dispatch":"Gjenoppta konfigurert gjestegenerering") :
      (en?"Pause guest dispatch":"Sett gjestegenerering på pause")}</button>
    <form onSubmit={async event=>{
      event.preventDefault();
      if (busy) return;
      const fields=new FormData(event.currentTarget);
      setBusy(true);setRights("idle");
      try {
        const result=await fetch("/api/admin/studio-control",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({action:"restrict",asset:fields.get("asset"),caseId:fields.get("case")})});
        setRights(result.ok?"success":"failed");
      } catch { setRights("failed"); }
      finally { setBusy(false); }
    }}>
      <label>{en?"Private image reference":"Privat bildereferanse"} <input name="asset" required/></label>
      <label>{en?"Support case ID":"Saksnummer"} <input name="case" required/></label>
      <button disabled={busy}>{en?"Restrict image for this case":"Begrens bildet i denne saken"}</button>
    </form>
    {rights==="success" && <p role="status">{en?"Restriction recorded.":"Begrensningen er registrert."}</p>}
    {rights==="failed" && <p role="alert">{en?"Check the image reference and support case.":"Kontroller bildereferansen og saken."}</p>}
    {error && <p role="alert">{en?"The change could not be confirmed.":"Endringen kunne ikke bekreftes."}</p>}
  </div>;
}
