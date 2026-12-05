"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { StudioMailbox } from "./studio-mailbox";
import { StudioHumanCheck } from "./studio-human-check";
import { GuestBatchProgress, type GuestBatchOutput } from "./guest-batch-progress";
import { imageInputPermission, renderConsentVersion } from "@/lib/render-processing-consent";
import { remainingRendersLabel } from "@/lib/render-entitlement";

const activeStates = new Set(["QUEUED","RUNNING"]);
function activeBatchKey(parent?:string) {
  return parent ? "vn:active-render:"+parent : "vn:active-render";
}
export function savedActiveBatch(parent?:string) {
  try { return sessionStorage.getItem(activeBatchKey(parent)); }
  catch { return null; }
}
function rememberBatch(parent:string|undefined,id?:string) {
  try {
    if (id) sessionStorage.setItem(activeBatchKey(parent),id);
    else sessionStorage.removeItem(activeBatchKey(parent));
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
function verifiedAllowance(data:{status?:string;allowance?:{remaining?:number}}|null) {
  const remaining=data?.allowance?.remaining;
  return data?.status==="verified" && typeof remaining==="number" && Number.isInteger(remaining) && remaining>=0 ? remaining : null;
}
async function upload(files:File[], parent?:string, priorIds:string[] = []) {
  const list=await Promise.all(files.map(async file=>{
    const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer()));
    return {basis:"owned",size:file.size,type:file.type,digest:Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")};
  }));
  const {ids}=await post("/api/studio/sources",{declaration:"private-intake-v1",files:list,
    ...(parent ? {rework:parent,priorIds,permission:renderConsentVersion} : {})});
  if (!Array.isArray(ids) || ids.length!==files.length || ids.some(id=>typeof id!=="string")) throw Error();
  for (const [index,file] of files.entries()) {
    const response=await fetch("/api/studio/sources?id="+encodeURIComponent(ids[index]),
      {method:"POST",headers:{"Content-Type":file.type},body:file});
    if (!response.ok || (await response.json()).id!==ids[index]) throw Error();
  }
  return [...priorIds,...ids as string[]];
}

export function GuestBatch({en,open,files,prompt,ratio,count,sitekey,permitted,parent,priorIds,controlled=false,requirements,historyRevision,reworkEmail}:{
  en:boolean;open:boolean;files:File[];prompt:string;ratio:string;count:number;sitekey:string;permitted:boolean;parent?:string;priorIds:string[];controlled?:boolean;
  requirements?:string;historyRevision?:string;reworkEmail?:string;
}) {
  const [email,setEmail]=useState("");
  const [remaining,setRemaining]=useState<number|null>(null);
  const [binding,setBinding]=useState("");
  const [consentReceipt,setConsentReceipt]=useState("");
  const [busy,setBusy]=useState(false);
  const [batch,setBatch]=useState("");
  const [notice,setNotice]=useState("");
  const [insufficient,setInsufficient]=useState(false);
  const [exhausted,setExhausted]=useState(false);
  const [requestState,setRequestState]=useState<"idle"|"pending"|"sent"|"failed">("idle");
  const [jobs,setJobs]=useState<GuestBatchOutput[]>([]);
  const [delivery,setDelivery]=useState("");
  const [retry,setRetry]=useState(0);
  const [reverify,setReverify]=useState(false);
  const prepared=useRef<{id:string;ids:string[];prompt:string;ratio:string;count:number;model:string;permission:string;
    email:string;language:string;declaration:string;parent?:string;requirements?:string;historyRevision?:string}|undefined>(undefined);
  const inFlight=useRef(false);
  const t=useCallback((eng:string,nb:string)=>en ? eng : nb,[en]);

  useEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      const requested=new URLSearchParams(location.search).get("rework");
      const saved=(!requested || requested===parent) && savedActiveBatch(parent);
      if (saved) setBatch(saved);
    });
    return ()=>cancelAnimationFrame(frame);
  },[parent]);

  const jobStates=jobs.map(job=>job.state).join(",");
  useEffect(()=>{
    if (!open) return;
    const controller=new AbortController();
    async function refreshAllowance() {
      try {
        const reply=await fetch("/api/studio/mailbox?guest=1",{cache:"no-store",signal:controller.signal});
        const verified=reply.ok ? await reply.json() : null;
        if (!controller.signal.aborted) setRemaining(verifiedAllowance(verified));
      } catch {
        if (!controller.signal.aborted) setRemaining(null);
      }
    }
    void refreshAllowance();
    window.addEventListener("focus",refreshAllowance);
    return ()=>{controller.abort();window.removeEventListener("focus",refreshAllowance);};
  },[open,email,batch,jobStates]);

  async function prepare(address:string) {
    if (inFlight.current || !permitted) return;
    setEmail(address);
    inFlight.current=true;setBusy(true);setNotice("");setInsufficient(false);setExhausted(false);
    try {
      const mailbox=await fetch("/api/studio/mailbox?guest=1",{cache:"no-store"});
      const verified=mailbox.ok ? await mailbox.json() : null;
      const remaining=verifiedAllowance(verified);
      setRemaining(remaining);
      if (remaining===null) {
        setEmail("");
        setReverify(true);
        setNotice(t("Verify your email again before sending your references. Your draft is still here.","Bekreft e-posten på nytt før referansene dine sendes. Utkastet ditt er bevart."));
        return;
      }
      if (remaining<count) {
        setInsufficient(true);
        setExhausted(remaining===0);
        setNotice(remaining>0
          ? remainingRendersLabel(remaining,en)+". "+t("Close this dialog and select fewer outputs in Image settings.","Lukk dette vinduet og velg færre bilder under Bildeinnstillinger.")
          : t("You’ve used your free renders. You can ask VastuNord for more.","Du har brukt de gratis genereringene. Du kan be VastuNord om flere."));
        return;
      }
      prepared.current ??= {id:crypto.randomUUID(),ids:await upload(files,parent,priorIds),prompt,ratio,count,
        model:"fast",permission:imageInputPermission,declaration:renderConsentVersion,
        email:address,language:en?"en":"nb-NO",...(parent ? {parent} : {}),
        ...(requirements ? {requirements} : {}),...(historyRevision ? {historyRevision} : {})};
      const data=await post(endpoint("challenge"),prepared.current);
      setConsentReceipt(data.consentReceipt);
      setBinding(data.binding);
    } catch (error) {
      const status=error instanceof Error ? error.message : "";
      if (status==="401") {
        prepared.current=undefined;
        setEmail("");setReverify(true);
        setNotice(t("Verify your email again. Your draft is still here.","Bekreft e-posten på nytt. Utkastet ditt er bevart."));
      } else {
        setNotice(historyRevision && status==="409"
          ? t("Earlier changes have changed or expired. Reopen the saved draft or turn off earlier changes.","Tidligere endringer er endret eller utløpt. Åpne det lagrede utkastet på nytt eller fjern valget for tidligere endringer.")
          : parent && ["403","404","410"].includes(status)
            ? t("A saved image is unavailable. Reopen the render or remove the unavailable reference.","Et lagret bilde er utilgjengelig. Åpne genereringen på nytt eller fjern den utilgjengelige referansen.")
            : t("Could not prepare your render. Your draft is still here.","Kunne ikke klargjøre genereringen. Utkastet ditt er bevart."));
      }
    } finally {inFlight.current=false;setBusy(false);}
  }

  async function askForMore() {
    setRequestState("pending");
    try {
      await post("/api/studio/allowance",{email,locale:en?"en":"nb-NO"});
      setRequestState("sent");
    } catch {setRequestState("failed");}
  }

  const completeChallenge=useCallback(async(token:string)=>{
    if (!token && !inFlight.current) {
      setBinding("");
      setNotice(t("The human check expired or did not load. Verify again.","Kontrollen utløp eller lastet ikke. Bekreft på nytt."));
      return;
    }
    if (!token || !prepared.current || !consentReceipt || !permitted || inFlight.current) return;
    const id=prepared.current.id;
    inFlight.current=true;setBusy(true);setNotice("");
    try {
      await post(endpoint("admit"),{...prepared.current,token,binding,consentReceipt});
      rememberBatch(parent,id);setBatch(id);
      window.dispatchEvent(new Event("vn:render-allowance"));
    } catch (error) {
      const saved=await fetch(endpoint("status",id),{cache:"no-store"}).catch(()=>null);
      if (saved?.ok) {rememberBatch(parent,id);setBatch(id);}
      else if (error instanceof Error && error.message==="429") {
        const mailbox=await fetch("/api/studio/mailbox?guest=1",{cache:"no-store"}).catch(()=>null);
        const verified=mailbox?.ok ? await mailbox.json().catch(()=>null) : null;
        const remaining=verifiedAllowance(verified);
        setRemaining(remaining);
        if (remaining===0) {
          setInsufficient(true);setExhausted(true);
          setNotice(t("You’ve used your free renders. You can ask VastuNord for more.","Du har brukt de gratis genereringene. Du kan be VastuNord om flere."));
        } else setNotice(t("Studio has reached its current limit. Try again later.","Studio har nådd sin grense. Prøv igjen senere."));
      } else setNotice(t("Generation could not start. Check your description and try verification again.","Genereringen startet ikke. Sjekk beskrivelsen og prøv bekreftelsen på nytt."));
    } finally {setBinding("");inFlight.current=false;setBusy(false);}
  },[binding,consentReceipt,parent,permitted,t]);

  useEffect(()=>{
    if (!batch || notice || (jobs.length && !jobs.some(job=>activeStates.has(job.state)))) return;
    let current=true;
    const timer=window.setTimeout(async()=>{
      try {
        const response=await post(endpoint("advance",batch),{});
        if (current) {
          setJobs(response.jobs);setDelivery(response.delivery);
        }
      } catch {
        if (current) setNotice(t("Status is unavailable. Check again without starting another render.","Status er utilgjengelig. Sjekk igjen uten å starte en ny generering."));
      }
    },jobs.length?4500:100);
    return ()=>{current=false;clearTimeout(timer);};
  },[batch,jobs,notice,retry,t]);

  const ready=jobs.filter(job=>job.asset);
  return <section className="guest-batch">
    {remaining!==null && <small role="status">{remainingRendersLabel(remaining,en)}</small>}
    {permitted && !email && !batch && (reworkEmail && !reverify
      ? <button type="button" onClick={()=>void prepare(reworkEmail)}>{t("Verify","Bekreft")}</button>
      : <StudioMailbox en={en} sitekey={sitekey} freeGuest controlled={controlled} onAddressVerified={prepare}/>)}
    {binding && !batch && <StudioHumanCheck sitekey={sitekey} en={en} binding={binding} onToken={completeChallenge} action="studio_generation"/>}
    {busy && !batch && <GuestBatchProgress en={en} jobs={[]}/>}
    {email && !insufficient && !busy && !binding && !batch && <button type="button" title={t("Refresh render verification","Oppdater bekreftelsen")} onClick={()=>void prepare(email)}>{t("Verify","Bekreft")}</button>}
    {batch && <>
      <GuestBatchProgress en={en} jobs={jobs} batch={batch}/>
      {jobs.some(job=>job.state==="UNCERTAIN") && <p role="status">{t("A render is awaiting provider confirmation. Check status later.","En generering avventer bekreftelse fra leverandøren. Sjekk status senere.")}</p>}
      {delivery==="sent" && <p role="status">{t("Check your inbox for the private gallery link. You can also download here.","Se etter den private gallerilenken i innboksen. Du kan også laste ned bildet her.")}</p>}
      {delivery==="retry" && <p role="status">{t("Email delivery will retry. You can download your image now.","E-postlevering prøves igjen. Du kan laste ned bildet nå.")}</p>}
      {delivery==="failed" && <p role="status">{t("Email delivery could not be confirmed. Your download is still available.","E-postleveringen kunne ikke bekreftes. Nedlastingen er fortsatt tilgjengelig.")}</p>}
      {batch && (notice || jobs.some(job=>job.state==="UNCERTAIN")) &&
        <button type="button" onClick={()=>{setJobs([]);setNotice("");setRetry(retry+1);}}>{t("Check status","Sjekk status")}</button>}
      {["pending","retry","failed","unavailable"].includes(delivery) && ready.length>0 &&
        <button type="button" onClick={async()=>{
          const result=await post(endpoint("deliver",batch),{}).catch(()=>({delivery:"failed"}));
          setDelivery(result.delivery);
        }}>{t("Check email delivery","Sjekk e-postlevering")}</button>}
      {delivery==="empty" && <p role="status">{t("No image was completed.","Ingen bilder ble ferdige.")}</p>}
      {jobs.length>0 && jobs.every(job=>!activeStates.has(job.state) && job.state!=="UNCERTAIN") &&
        <button type="button" onClick={()=>{
          rememberBatch(parent);
          setReverify(false);setExhausted(false);setRequestState("idle");
          prepared.current=undefined;setBatch("");setJobs([]);setEmail("");setNotice("");setDelivery("");setConsentReceipt("");setInsufficient(false);
        }}>{t("New render","Ny generering")}</button>}
    </>}
    {notice && <p role="alert">{notice}</p>}
    {exhausted && !controlled && (requestState==="sent"
      ? <p role="status">{t("Request sent to VastuNord.","Forespørselen er sendt til VastuNord.")}</p>
      : <div><button type="button" onClick={()=>void askForMore()} disabled={requestState==="pending"}>
        {t("Request more renders","Be om flere genereringer")}</button>
        {requestState==="failed" && <p role="alert">{t("The request could not be sent. Try again.","Forespørselen kunne ikke sendes. Prøv igjen.")}</p>}</div>)}
  </section>;
}
