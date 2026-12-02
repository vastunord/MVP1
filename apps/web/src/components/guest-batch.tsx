"use client";

import { useEffect, useRef, useState } from "react";
import { StudioMailbox } from "./studio-mailbox";
import { StudioHumanCheck } from "./studio-human-check";

type Output = {id:string;state:string;asset:string|null;source?:string|null};
type RequestFields = {id:string;ids:string[];prompt:string;ratio:string;count:number;model:"fast";permission:"guest-owned-mnml-v1"};
const activeStates = new Set(["QUEUED","RUNNING"]);
const recoveryKey = "vn:private-render-batch";
function readRecovery() {
  try { return sessionStorage.getItem(recoveryKey); } catch { return null; }
}
function writeRecovery(id:string) {
  try { if (id) sessionStorage.setItem(recoveryKey,id); else sessionStorage.removeItem(recoveryKey); } catch {}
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
  const [verified,setVerified]=useState(false);
  const [recoverable,setRecoverable]=useState<{id:string;expiresAt:string}[]>([]);
  const [selectedCollection,setSelectedCollection]=useState("");
  const [binding,setBinding]=useState("");
  const [token,setToken]=useState("");
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [batch,setBatch]=useState("");
  const [jobs,setJobs]=useState<Output[]>([]);
  const [retry,setRetry]=useState(0);
  const prepared=useRef<RequestFields | undefined>(undefined);
  const inFlight=useRef(false);
  const [step,setStep]=useState<"prepare"|"check"|"status">("prepare");
  const [compare,setCompare]=useState(false);
  const [publication,setPublication]=useState<string[]>([]);
  const [restricted,setRestricted]=useState<string[]>([]);
  const [rightsStatus,setRightsStatus]=useState("");
  const successful=jobs.filter(item=>item.state==="SUCCEEDED" && item.asset && !restricted.includes(item.asset));
  const t=(english:string,norwegian:string)=>en ? english : norwegian;

  useEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      const saved=readRecovery();
      if (saved) {setBatch(saved);setStep("status");}
    });
    return ()=>cancelAnimationFrame(frame);
  },[]);
  useEffect(()=>{
    if (!verified) return;
    let current=true;
    post("/api/studio/session-results",{action:"recover"}).then(value=>{
      if(current) setRecoverable(value.collections);
    }).catch(()=>{});
    return ()=>{current=false;};
  },[verified]);
  useEffect(()=>{
    if (!batch || step!=="status" || notice || (jobs.length && !jobs.some(job=>activeStates.has(job.state)))) return;
    let current=true;
    const timer=window.setTimeout(async()=>{
      try {
        const response=await post(endpoint("advance",batch),{});
        if (current) setJobs(response.jobs);
      } catch {
        if (current) setNotice(en?"Status is unavailable. Check again without starting another render.":"Status er utilgjengelig. Sjekk igjen uten å starte en ny generering.");
      }
    },jobs.length?4500:100);
    return ()=>{current=false;clearTimeout(timer);};
  },[batch,step,jobs,notice,retry,en]);

  async function prepare() {
    if (!consent || !verified || inFlight.current || !files.length || prompt.trim().length<3) return;
    inFlight.current=true;setBusy(true);setNotice("");
    try {
      prepared.current ??= {id:crypto.randomUUID(),ids:await upload(files),prompt,ratio,count,model:"fast",permission:"guest-owned-mnml-v1"};
      const value=await post(endpoint("challenge"),prepared.current);
      setBinding(value.binding);setStep("check");setToken("");
    } catch {
      setNotice(t("Could not prepare the batch. The original draft is still here.","Kunne ikke klargjøre bildene. Utkastet er bevart."));
    } finally {inFlight.current=false;setBusy(false);}
  }
  async function admit() {
    if (!prepared.current || !token || inFlight.current) return;
    const id=prepared.current.id;
    inFlight.current=true;setBusy(true);setNotice("");
    try {
      await post(endpoint("admit"),{...prepared.current,token,binding});
      writeRecovery(id);
      setBatch(id);setStep("status");
      window.dispatchEvent(new Event("vn:render-allowance"));
    } catch (error) {
      // A reply can be lost after commit. Check ownership before preparing a new challenge.
      const saved=await fetch(endpoint("status",id),{cache:"no-store"}).catch(()=>null);
      if (saved?.ok) {
        writeRecovery(id);setBatch(id);setStep("status");
      } else {
        setStep("prepare");
        setNotice(error instanceof Error && error.message==="429"
          ? t("This batch exceeds the available daily capacity. Choose fewer outputs or check after the Oslo reset.","Denne forespørselen overskrider dagens kapasitet. Velg færre bilder eller prøv etter midnatt i Oslo.")
          : t("The batch could not be confirmed. Try verification again with this draft.","Forespørselen kunne ikke bekreftes. Prøv bekreftelsen på nytt med dette utkastet."));
      }
    } finally {inFlight.current=false;setBusy(false);setToken("");}
  }
  async function changeRights(asset:string,decision:"withdraw-processing"|"request-publication"|"withdraw-publication") {
    setRightsStatus("");
    try {
      await post("/api/studio/session-results",{action:"rights",asset,decision});
      if (decision==="withdraw-processing") setRestricted(items=>[...items,asset]);
      else setPublication(items=>decision==="request-publication" ? [...items,asset] : items.filter(item=>item!==asset));
      setRightsStatus(t("Your choice was recorded.","Valget ditt er registrert."));
    } catch {
      setRightsStatus(t("The change could not be recorded. Verify your mailbox and try again.","Endringen kunne ikke registreres. Bekreft e-postadressen og prøv igjen."));
    }
  }
  function image(asset:string,download=false) {
    return endpoint("asset",batch)+"&asset="+encodeURIComponent(asset)+(download?"&download=1":"");
  }
  const [mailState,setMailState]=useState<"idle"|"busy"|"sent"|"failed">("idle");
  const mailBusy=useRef(false);
  const complete=jobs.length>0 && !jobs.some(j=>activeStates.has(j.state));
  const anchor=successful[0]?.id ?? (verified && recoverable.some(item=>item.id===selectedCollection) ? selectedCollection : undefined);
  return <section className="guest-batch">
    {step==="prepare" && <>
      <StudioMailbox en={en} sitekey={sitekey} onVerified={setVerified} freeGuest/>
      {verified && <>
        {recoverable.length>0 && <label>{t("Recover a previous private gallery","Hent et tidligere privat galleri")}
          <select value={selectedCollection} onChange={event=>{setSelectedCollection(event.target.value);setMailState("idle");}}>
            <option value="">{t("Choose a gallery","Velg et galleri")}</option>
            {recoverable.map((item,index)=><option key={item.id} value={item.id}>{index+1} · {t("Available until","Tilgjengelig til")} {new Intl.DateTimeFormat(en?"en-GB":"nb-NO",{dateStyle:"medium",timeZone:"Europe/Oslo"}).format(new Date(item.expiresAt))}</option>)}
          </select></label>}
        <p>{t("Prajñā Lite · provider-native resolution · free private exports","Prajñā Lite · leverandørens oppløsning · gratis private bilder")}</p>
        <p>{files.length ? t("The first image supplies the room geometry. Additional images guide the design.",
          "Det første bildet gir rommets geometri. De andre bildene brukes som designreferanser.")
          : t("Add a room image to use Prajñā Lite.","Legg til et rombilde for å bruke Prajñā Lite.")}</p>
        <label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> {t(
          "I created the attached images and allow VastuNord to store them privately and send the selected images and brief to MNML for this render. My input contains no personal data or third-party work.",
          "Jeg har laget bildene og gir VastuNord tillatelse til privat lagring og til å sende bildene og utkastet til MNML for denne genereringen. Materialet inneholder ingen personopplysninger eller tredjepartsverk.")}</label>
        <button type="button" disabled={!consent||busy||!files.length||prompt.trim().length<3} onClick={prepare}>
          {busy?t("Preparing…","Klargjør …"):t("Verify this render request","Bekreft genereringsforespørselen")}</button>
      </>}
    </>}
    {step==="check" && <>
      <StudioHumanCheck sitekey={sitekey} en={en} binding={binding} onToken={setToken} action="studio_generation"/>
      <button type="button" disabled={busy||!token} onClick={admit}>{t("Generate","Generer")} · {count}</button>
      <button type="button" disabled={busy} onClick={()=>{setStep("prepare");setToken("");}}>{t("Refresh verification","Oppdater bekreftelsen")}</button>
    </>}
    {step==="status" && <>
      {notice && <button type="button" onClick={()=>{setNotice("");setRetry(retry+1);}}>{t("Check status","Sjekk status")}</button>}
      <p role="status">{jobs.length ? t(`${successful.length} of ${jobs.length} images ready`,`${successful.length} av ${jobs.length} bilder klare`) : t("Checking private batch…","Sjekker privat generering …")}</p>
      <ul>{jobs.map((job,index)=><li key={job.id}>
        {job.asset && restricted.includes(job.asset) ? t("Image withdrawn","Bildet er trukket tilbake") : job.asset ? <>
          <a className="review-download" href={image(job.asset,true)}>{t("Download full-resolution image","Last ned i full oppløsning")} {index+1}</a>
          {/* Private byte routes are authenticated by both the draft and verified mailbox. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image(compare && job.source ? job.source : job.asset)} alt={t(compare?"Original geometry":"Private design result",compare?"Opprinnelig geometri":"Privat designresultat")}/>
          <details><summary>{t("Image privacy and permissions","Personvern og bildetillatelser")}</summary>
            <p>{t("Image reference","Bildereferanse")} {job.asset}</p>
            <button type="button" disabled={publication.includes(job.asset!)} onClick={()=>void changeRights(job.asset!,"request-publication")}>
              {t("Allow website publication review","Tillat vurdering for publisering på nettstedet")}
            </button>
            <button type="button" onClick={()=>void changeRights(job.asset!,"withdraw-publication")}>
              {t("Withdraw publication permission","Trekk tilbake publiseringstillatelsen")}
            </button>
            <button type="button" onClick={()=>{
              if(window.confirm(t("Withdraw this image and disable its private downloads?","Trekke tilbake bildet og stenge privat nedlasting?")))
                void changeRights(job.asset!,"withdraw-processing");
            }}>{t("Withdraw this image","Trekk tilbake dette bildet")}</button>
          </details>
        </> : t(
          ({QUEUED:"Queued",RUNNING:"Rendering",FAILED:"Failed",CANCELLED:"Cancelled",UNCERTAIN:"Provider outcome pending reconciliation"} as Record<string,string>)[job.state] ?? job.state,
          ({QUEUED:"I kø",RUNNING:"Genererer",FAILED:"Feilet",CANCELLED:"Avbrutt",UNCERTAIN:"Leverandørstatus avventer avstemming"} as Record<string,string>)[job.state] ?? job.state)}
      </li>)}</ul>
      {rightsStatus && <p role="status">{rightsStatus}</p>}
      {successful.some(job=>job.source) && <button type="button" aria-pressed={compare} onClick={()=>setCompare(!compare)}>{t("Compare with original","Sammenlign med originalen")}</button>}
      {complete && <button type="button" onClick={()=>{
        writeRecovery("");prepared.current=undefined;setJobs([]);setBatch("");setMailState("idle");setNotice("");setStep("prepare");setConsent(false);
      }}>{t("Return to draft","Tilbake til utkastet")}</button>}
    </>}
    {anchor && <form onSubmit={async event=>{
        event.preventDefault();
        if(mailBusy.current)return;
        mailBusy.current=true;setMailState("busy");
        const details=new FormData(event.currentTarget,(event.nativeEvent as SubmitEvent).submitter);
        const email=details.get("email");
        const action=details.get("action")==="rotate"?"rotate":"send";
        try {
          await post("/api/studio/session-results",{action,guest:true,id:anchor,email,consent:true,language:en?"en":"nb"});
          setMailState(action==="send"?"sent":"idle");
          if(action==="rotate") setNotice(t("Previously emailed links have been revoked.","Tidligere sendte lenker er trukket tilbake."));
        } catch {setMailState("failed");}
        finally {mailBusy.current=false;}
      }}>
        <p>{t("Private gallery","Privat galleri")} · /guest-result#••••••••</p>
        <label>{t("Verified email","Bekreftet e-post")} <input name="email" type="email" autoComplete="email" required/></label>
        <button type="submit" name="action" value="send" disabled={mailState==="busy"||mailState==="sent"}>{t("Email my private gallery","Send mitt private galleri")}</button>
        <button type="submit" name="action" value="rotate" disabled={mailState==="busy"}>
          {t("Revoke emailed gallery links","Trekk tilbake sendte gallerilenker")}
        </button>
        <span role="status">{mailState==="sent"?t("Link sent. Check your inbox.","Lenken er sendt. Sjekk innboksen."):
          mailState==="failed"?t("Delivery could not be confirmed. Check your verified address or try again.","Kunne ikke bekrefte levering. Kontroller e-postadressen eller prøv igjen."):""}</span>
      </form>}
    {notice && <p role="alert">{notice}</p>}
  </section>;
}
