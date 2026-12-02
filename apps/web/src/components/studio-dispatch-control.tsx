"use client";
import { useState } from "react";

export function StudioDispatchControl({en,initial}:{en:boolean;initial:boolean}) {
  const [paused,setPaused]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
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
    {error && <p role="alert">{en?"The change could not be confirmed.":"Endringen kunne ikke bekreftes."}</p>}
  </div>;
}
