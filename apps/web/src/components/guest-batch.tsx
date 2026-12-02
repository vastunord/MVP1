"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { StudioMailbox } from "./studio-mailbox";
import { StudioHumanCheck } from "./studio-human-check";

type Output = {id:string;state:string;asset:string|null;source?:string|null};
const activeStates = new Set(["QUEUED","RUNNING"]);
const activeBatchKey = "vn:active-render";
function rememberBatch(id?:string) {
  try {
    if (id) sessionStorage.setItem(activeBatchKey,id);
    else sessionStorage.removeItem(activeBatchKey);
  } catch {}
}

function endpoint(action:string,id?:string) {
  return "/api/studio/batches?"+new URLSearchParams(id ? {action,id} : {action});
}
async function post(path:string, data:unknown) {
  const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
  if (!response.ok) throw Error(String(response.status));
  return response.json();
}
async function upload(files:File[]) {
  const list=await Promise.all(files.map(async file=>{
    const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer()));
    return {basis:"owned",size:file.size,type:file.type,digest:Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")};
  }));
  const {ids}=await post("/api/studio/sources",{declaration:"private-intake-v1",files:list});
  if (!Array.isArray(ids) || ids.length!==files.length || ids.some(id=>typeof id!=="string")) throw Error();
  for (const [index,file] of files.entries()) {
    const response=await fetch("/api/studio/sources?id="+encodeURIComponent(ids[index]),
      {method:"POST",headers:{"Content-Type":file.type},body:file});
    if (!response.ok || (await response.json()).id!==ids[index]) throw Error();
  }
  return ids as string[];
}

export function GuestBatch({en,files,prompt,ratio,count,sitekey}:{
  en:boolean;files:File[];prompt:string;ratio:string;count:number;sitekey:string;
}) {
  const [consent,setConsent]=useState(false);
  const [email,setEmail]=useState("");
  const [binding,setBinding]=useState("");
  const [busy,setBusy]=useState(false);
  const [batch,setBatch]=useState("");
  const [notice,setNotice]=useState("");
  const [withdrawn,setWithdrawn]=useState<string[]>([]);
  const [jobs,setJobs]=useState<Output[]>([]);
  const [delivery,setDelivery]=useState("");
  const [retry,setRetry]=useState(0);
  const prepared=useRef<{id:string;ids:string[];prompt:string;ratio:string;count:number;model:string;permission:string;email:string;language:string}|undefined>(undefined);
  const inFlight=useRef(false);
  const t=useCallback((eng:string,nb:string)=>en ? eng : nb,[en]);

  useEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      try {
        const saved=sessionStorage.getItem(activeBatchKey);
        if (saved) {setConsent(true);setBatch(saved);}
      } catch {}
    });
    return ()=>cancelAnimationFrame(frame);
  },[]);

  async function prepare(address:string) {
    if (inFlight.current) return;
    setEmail(address);
    inFlight.current=true;setBusy(true);setNotice("");
    try {
      prepared.current ??= {id:crypto.randomUUID(),ids:await upload(files),prompt,ratio,count,model:"fast",permission:"guest-owned-mnml-v1",email:address,language:en?"en":"nb-NO"};
      const data=await post(endpoint("challenge"),prepared.current);
      setBinding(data.binding);
    } catch {
      setNotice(t("Could not prepare your render. Your draft is still here.","Kunne ikke klargjøre genereringen. Utkastet ditt er bevart."));
    } finally {inFlight.current=false;setBusy(false);}
  }

  const completeChallenge=useCallback(async(token:string)=>{
    if (!token && !inFlight.current) {
      setBinding("");
      setNotice(t("The human check expired or did not load. Verify again.","Kontrollen utløp eller lastet ikke. Bekreft på nytt."));
      return;
    }
    if (!token || !prepared.current || inFlight.current) return;
    const id=prepared.current.id;
    inFlight.current=true;setBusy(true);setNotice("");
    try {
      await post(endpoint("admit"),{...prepared.current,token,binding});
      rememberBatch(id);setBatch(id);
      window.dispatchEvent(new Event("vn:render-allowance"));
    } catch (error) {
      const saved=await fetch(endpoint("status",id),{cache:"no-store"}).catch(()=>null);
      if (saved?.ok) {rememberBatch(id);setBatch(id);}
      else setNotice(error instanceof Error && error.message==="429"
        ? t("Prana or Studio has reached its current limit. Try again later.","Prana eller Studio har nådd sin grense. Prøv igjen senere.")
        : t("Generation could not start. Check your description and try verification again.","Genereringen startet ikke. Sjekk beskrivelsen og prøv bekreftelsen på nytt."));
    } finally {setBinding("");inFlight.current=false;setBusy(false);}
  },[binding,t]);

  useEffect(()=>{
    if (!batch || notice || (jobs.length && !jobs.some(job=>activeStates.has(job.state)))) return;
    let current=true;
    const timer=window.setTimeout(async()=>{
      try {
        const response=await post(endpoint("advance",batch),{});
        if (current) {
          if (response.jobs.every((job:Output)=>!activeStates.has(job.state) && job.state!=="UNCERTAIN")) rememberBatch();
          setJobs(response.jobs);setDelivery(response.delivery);
        }
      } catch {
        if (current) setNotice(t("Status is unavailable. Check again without starting another render.","Status er utilgjengelig. Sjekk igjen uten å starte en ny generering."));
      }
    },jobs.length?4500:100);
    return ()=>{current=false;clearTimeout(timer);};
  },[batch,jobs,notice,retry,t]);

  const ready=jobs.filter(job=>job.asset&&!withdrawn.includes(job.asset));
  return <section className="guest-batch">
    {!consent && <div className="render-first-consent">
      <p>{t("I created any images I attach and have permission to share them. I allow VastuNord to store them privately, use Prana to refine my description and send the brief and any images to MNML to create my render. I’ve removed personal data and any material I don’t have permission to use.",
        "Jeg har laget eventuelle bilder jeg legger ved og har tillatelse til å dele dem. Jeg samtykker til at VastuNord lagrer bildene privat, bruker Prana til å forbedre beskrivelsen og sender beskrivelsen og eventuelle bilder til MNML for generering. Jeg har fjernet personopplysninger og materiale jeg ikke har tillatelse til å bruke.")}</p>
      <button type="button" onClick={()=>setConsent(true)}>{t("Accept","Godta")}</button>
    </div>}
    {consent && !email && !batch && <StudioMailbox en={en} sitekey={sitekey} freeGuest onAddressVerified={prepare}/>}
    {binding && !batch && <StudioHumanCheck sitekey={sitekey} en={en} binding={binding} onToken={completeChallenge} action="studio_generation"/>}
    {busy && <p role="status">{t("Preparing your render…","Klargjør bildet …")}</p>}
    {email && !busy && !binding && !batch && <button type="button" title={t("Refresh render verification","Oppdater bekreftelsen")} onClick={()=>void prepare(email)}>{t("Verify","Bekreft")}</button>}
    {batch && <>
      <p role="status">{jobs.length
        ? t(`${ready.length} of ${jobs.length} images ready`,`${ready.length} av ${jobs.length} bilder klare`)
        : t("Generating…","Genererer …")}</p>
      {jobs.some(job=>job.state==="UNCERTAIN") && <p role="status">{t("A render is awaiting provider confirmation. Check status later.","En generering avventer bekreftelse fra leverandøren. Sjekk status senere.")}</p>}
      {delivery==="sent" && <p role="status">{t("Private gallery link emailed.","Privat gallerilenke sendt.")}</p>}
      {ready.length>0 && <ul>{ready.map((job,index)=><li key={job.id}>
        <a className="review-download" href={endpoint("asset",batch)+"&asset="+encodeURIComponent(job.asset!)+"&download=1"}>
          {t("Download image","Last ned bilde")} {ready.length>1?index+1:""}
        </a>
        <details><summary>{t("Image privacy","Personvern for bildet")}</summary>
          <button type="button" onClick={async()=>{
            if (!job.asset || !window.confirm(t("Remove this image from private downloads?","Fjerne dette bildet fra private nedlastinger?"))) return;
            try {
              await post("/api/studio/session-results",{action:"rights",asset:job.asset,decision:"withdraw-processing"});
              setWithdrawn(items=>[...items,job.asset!]);
            } catch {setNotice(t("Could not withdraw the image.","Kunne ikke trekke tilbake bildet."));}
          }}>{t("Withdraw image","Trekk tilbake bildet")}</button>
        </details>
      </li>)}</ul>}
      {batch && (notice || jobs.some(job=>job.state==="UNCERTAIN")) &&
        <button type="button" onClick={()=>{setJobs([]);setNotice("");setRetry(retry+1);}}>{t("Check status","Sjekk status")}</button>}
      {(delivery==="failed" || delivery==="unavailable") && ready.length>0 &&
        <button type="button" onClick={async()=>{
          const result=await post(endpoint("deliver",batch),{}).catch(()=>({delivery:"failed"}));
          setDelivery(result.delivery);
        }}>{t("Retry email delivery","Prøv e-postlevering på nytt")}</button>}
      {delivery==="empty" && <p role="status">{t("No image was completed.","Ingen bilder ble ferdige.")}</p>}
      {jobs.length>0 && jobs.every(job=>!activeStates.has(job.state) && job.state!=="UNCERTAIN") &&
        <button type="button" onClick={()=>{
          prepared.current=undefined;setBatch("");setJobs([]);setEmail("");setNotice("");setDelivery("");setConsent(false);
        }}>{t("New render","Ny generering")}</button>}
    </>}
    {notice && <p role="alert">{notice}</p>}
  </section>;
}
