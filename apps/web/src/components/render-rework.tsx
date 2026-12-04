"use client";

import { useEffect, useState } from "react";
import { StudioMailbox } from "./studio-mailbox";
import { maxRenderInputs } from "@/lib/render-entitlement";

export type ReworkDraft={id:string;asset:string;brief:string;ratio:string;original:string|null;references:string[];unavailable:number;
  project?:{requirements:string;entries:{id:string;brief:string}[];revision:string}};
export const reworkImage=(id:string,asset:string)=>"/api/studio/rework?"+new URLSearchParams({id,image:asset});

export function RenderRework({en,sitekey,files,draft,selection,restore,select,clear}:{
  en:boolean;sitekey?:string;files:number;draft:ReworkDraft|null;selection:string[];
  restore:(value:ReworkDraft)=>void;select:(value:string[])=>void;clear:()=>void;
}) {
  const [id,setId]=useState("");
  const [state,setState]=useState("loading");
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const requested=new URLSearchParams(location.search).get("rework");
    if (!requested || !/^[a-f0-9-]{36}$/i.test(requested)) return;
    const controller=new AbortController();
    fetch("/api/studio/rework?"+new URLSearchParams({id:requested}),{cache:"no-store",signal:controller.signal})
      .then(async response=>{
        if (controller.signal.aborted) return;
        setId(requested);
        if (response.status===401) {setState("mailbox");return;}
        if (!response.ok) {setState("unavailable");return;}
        const value:ReworkDraft=await response.json();
        if (!controller.signal.aborted) {restore(value);setState("ready");}
      }).catch(()=>{if (!controller.signal.aborted) {setId(requested);setState("unavailable");}});
    return ()=>controller.abort();
  },[attempt,restore]);
  function reset() {
    const url=new URL(location.href);
    url.searchParams.delete("rework");
    history.replaceState(history.state,"",url);
    setId("");clear();
  }
  if (!id) return null;
  return <section className="render-rework" aria-label={en?"Rework in Studio":"Bearbeid i Studio"}>
    <div className="render-rework-heading">
      <strong>{en?"Rework in Studio":"Bearbeid i Studio"}</strong>
      <button type="button" onClick={reset}>{en?"Clear rework":"Fjern bearbeiding"}</button>
    </div>
    {state==="mailbox" && sitekey && <>
      <p>{en?"Verify the email used for this render to restore a draft.":"Bekreft e-posten som ble brukt for å hente utkastet."}</p>
      <StudioMailbox en={en} sitekey={sitekey} freeGuest verificationOnly onAddressVerified={()=>{setState("loading");setAttempt(old=>old+1);}}/>
    </>}
    {state==="loading" && <p role="status">{en?"Opening your draft…":"Åpner utkastet …"}</p>}
    {(state==="unavailable" || (state==="mailbox" && !sitekey)) && <p role="status">
      {en?"This private render cannot be reopened here. You can describe a new design or add an image you have permission to use.":"Denne private genereringen kan ikke åpnes her. Du kan beskrive et nytt design eller legge til et bilde du har tillatelse til å bruke."}
    </p>}
    {state==="ready" && draft && <>
      <p>{en?"Your brief is restored. Review Project requirements before requesting another image.":"Beskrivelsen er hentet. Se gjennom prosjektkravene før du ber om et nytt bilde."}</p>
      {draft.unavailable>0 && <p>{en?"Some earlier inputs are no longer available.":"Noen tidligere referanser er ikke lenger tilgjengelige."}</p>}
      <div className="render-rework-sources">
        {[draft.asset,draft.original,...draft.references].filter((asset):asset is string=>Boolean(asset)).map(asset=>{
          const primary=asset===draft.asset || asset===draft.original;
          const checked=selection.includes(asset);
          const alternate=primary ? selection.find(item=>item===draft.asset || item===draft.original) : undefined;
          const label=asset===draft.asset ? (en?"Use previous render":"Bruk forrige generering") :
            asset===draft.original ? (en?"Use original input":"Bruk originalbildet") :
            (en?"Keep reference ":"Behold referanse ")+(draft.references.indexOf(asset)+1);
          return <label key={asset}>
            {/* This private image is already resized and never touches the public image optimizer. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={reworkImage(draft.id,asset)} alt="" loading="lazy"/>
            <input type="checkbox" checked={checked} disabled={!checked && !alternate && selection.length+files>=maxRenderInputs}
              onChange={({target})=>select(target.checked
                ? primary ? [asset,...selection.filter(item=>item!==alternate)] : [...selection,asset]
                : selection.filter(item=>item!==asset))}/>
            <small>{label}</small>
          </label>;
        })}
      </div>
      {selection.length+files>=maxRenderInputs && <small>{en?"Up to three inputs. Remove one to add another.":"Inntil tre bilder. Fjern ett for å legge til et nytt."}</small>}
    </>}
  </section>;
}
