"use client";
import { useEffect, useRef, useState } from "react";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/image-upload-policy";
import type { RenderSelection } from "@/lib/studio-render";

export function GuestSource({en,ready,selection,allowReferences,select,preview}:{en:boolean;ready:boolean;selection:RenderSelection;allowReferences:boolean;select:(selection:RenderSelection)=>void;preview:(src:string)=>void}) {
  const [busy,setBusy]=useState(false), [error,setError]=useState("");
  const local=useRef("");
  const changed=useRef(false);
  useEffect(()=>()=>{if(local.current)URL.revokeObjectURL(local.current);},[]);
  useEffect(()=>{
    const abort=new AbortController();
    void fetch("/api/guest/studio?action=session",{signal:abort.signal,cache:"no-store"}).then(async r=>{
      if(!r.ok) return;
      const data=await r.json(); if(data.projectId && !abort.signal.aborted && !changed.current)select({projectId:data.projectId,sourceAssetId:"",referenceIds:[]});
    }).catch(()=>{});
    return ()=>abort.abort();
  },[select]);
  async function upload(file:File|undefined, reference=false) {
    if(!file || busy)return;
    if(!IMAGE_TYPES.some(type=>type===file.type) || file.size<1 || file.size>MAX_IMAGE_BYTES){setError(en?"Choose a JPEG, PNG or WebP up to 4 MiB.":"Velg JPEG, PNG eller WebP på opptil 4 MiB.");return;}
    if(!ready){if(local.current)URL.revokeObjectURL(local.current);local.current=URL.createObjectURL(file);preview(local.current);return;}
    if(reference && (!selection.sourceAssetId || selection.referenceIds.length>=2))return;
    changed.current=true;setBusy(true);setError("");
    try {
      const r=await fetch("/api/guest/studio?action=upload",{method:"POST",headers:{"Content-Type":file.type},body:file});
      if(!r.ok)throw Error();
      const {assetId,projectId}=await r.json();
      if(reference){
        if(projectId!==selection.projectId)throw Error();
        select({...selection,referenceIds:[...selection.referenceIds,assetId]});
      }else{
        select({projectId,sourceAssetId:assetId,referenceIds:[]});
        preview("/api/guest/studio?action=asset&id="+encodeURIComponent(assetId));
      }
    }catch{setError(en?"Could not save that photo. Try again later.":"Kunne ikke lagre bildet. Prøv igjen senere.");}finally{setBusy(false);}
  }
  return <><label className="source-drop-area" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void upload(e.dataTransfer.files[0]);}}
    onPaste={e=>{const f=e.clipboardData.files[0];if(f){e.preventDefault();void upload(f);}}}>
    {en?"Choose, drop or paste a guest photo":"Velg, slipp eller lim inn et gjestebilde"}
    <input type="file" accept={IMAGE_TYPES.join(",")} disabled={busy} onChange={e=>void upload(e.target.files?.[0])}/>
    <small>{ready?(en?"No account required. Up to five guest renders per network and guest session. Access in this browser lasts seven days.":"Ingen konto nødvendig. Inntil fem gjestebilder per nettverk og gjesteøkt. Tilgang fra denne nettleseren varer i sju dager."):(en?"Guest renders are temporarily unavailable. You can preview your photo on this device.":"Gjestevisualisering er midlertidig utilgjengelig. Du kan forhåndsvise bildet på denne enheten.")}</small>
    <small>JPEG, PNG, WebP · 4 MiB</small>
    {busy && <span role="status">{en?"Saving photo…":"Lagrer bildet …"}</span>}{error && <span role="alert">{error}</span>}
  </label>
    {ready && allowReferences && selection.sourceAssetId && <fieldset className="guest-references"><legend>{en?"Style references":"Stilreferanser"}</legend>
      {selection.referenceIds.map((id,i)=><button key={id} type="button" disabled={busy} onClick={()=>select({...selection,referenceIds:selection.referenceIds.filter(ref=>ref!==id)})}>
        {/* eslint-disable-next-line @next/next/no-img-element -- cookie-protected guest media uses same-origin retrieval. */}
        <img src={"/api/guest/studio?action=asset&id="+encodeURIComponent(id)} width="48" height="48" alt=""/>
        {en?"Remove reference":"Fjern referanse"} {i+1}</button>)}
      {selection.referenceIds.length<2 && <label>{en?"Add reference photo":"Legg til referansebilde"}<input type="file" disabled={busy} accept={IMAGE_TYPES.join(",")} onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";void upload(file,true);}}/></label>}
    </fieldset>}
  </>;
}

export function SessionDelivery({id,en,guest}:{id:string;en:boolean;guest:boolean}) {
  const [state,setState]=useState<"idle"|"sending"|"sent"|"failed">("idle");
  const form = useRef<HTMLFormElement>(null);
  return <form ref={form} className="guest-delivery" onSubmit={async e=>{
    e.preventDefault();
    if(state==="sending" || state==="sent")return;
    const body=new FormData(e.currentTarget);setState("sending");
    try{const r=await fetch("/api/studio/session-results",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({action:"send",guest,id,email:guest?body.get("email"):undefined,consent:true,supportCopy:body.has("supportCopy"),language:en?"en":"nb-NO"})});if(!r.ok)throw Error();setState("sent");}
    catch{setState("failed");}
  }}>
    {guest?<label>{en?"Email me my session results (optional)":"Send øktens resultater på e-post (valgfritt)"}
      <input name="email" required type="email" autoComplete="email" maxLength={254} disabled={state==="sent"}/></label>:
      <p>{en?"Send a download link to my verified account email.":"Send en nedlastingslenke til den bekreftede e-postadressen min."}</p>}
    <label><input name="supportCopy" type="checkbox" disabled={state==="sending"||state==="sent"}/>
      {en?"Also send a copy to Vastu Nord support. They will see my email address and can download the linked images for 24 hours.":"Send også en kopi til Vastu Nord kundestøtte. De kan se e-postadressen min og laste ned de tilknyttede bildene i 24 timer."}</label>
    <button type="submit" disabled={state==="sending"||state==="sent"}>{en?"Send my link":"Send lenken min"}</button>
    {state==="sent" && <button type="button" onClick={async () => {
      const email=form.current?.querySelector<HTMLInputElement>('input[name="email"]')?.value;
      setState("sending");
      try {
        const r=await fetch("/api/studio/session-results",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({action:"rotate",id,guest,email})});
        if (!r.ok) throw Error();
        setState("idle");
      } catch { setState("failed"); }
    }}>{en ? "Revoke shared links for this collection" : "Trekk tilbake delte lenker til denne samlingen"}</button>}
    <small>{en?"Anyone with this link can download the completed watermarked images from this session for 24 hours. For a result reopened from an earlier session, the link includes only that image.":"Alle med lenken kan laste ned de ferdige, vannmerkede bildene fra denne økten i 24 timer. Åpner du et resultat fra en tidligere økt, gjelder lenken bare det bildet."}</small>
    <span role="status">{state==="sent"?(en?"Link sent. Check your inbox.":"Lenken er sendt. Sjekk innboksen."):state==="failed"?(en?"Could not send the link. You can still download here.":"Kunne ikke sende lenken. Du kan fortsatt laste ned her."):""}</span>
  </form>;
}
