"use client";
import {useRef,useState,type FormEvent} from "react";

export function ReportConstruction({en}:{en:boolean}){
  const [state,setState]=useState<"idle"|"pending"|"ready"|"error">("idle");
  const [contact,setContact]=useState(""),[jobs,setJobs]=useState<string[]>([]),[job,setJob]=useState("");
  const [looked,setLooked]=useState(false);
  const pending=useRef(false);
  async function lookup(){
    if(!contact || pending.current)return;
    pending.current=true;setState("pending");setLooked(false);setJobs([]);setJob("");
    try{
      const reply=await fetch("/api/admin/support/construction-copy?"+new URLSearchParams({contactId:contact}),{cache:"no-store"});
      if(!reply.ok)throw Error();
      const body=await reply.json();
      if(!Array.isArray(body.jobIds) || !body.jobIds.every((v:unknown)=>typeof v==="string"))throw Error();
      setJobs(body.jobIds);setJob(body.jobIds[0]??"");setLooked(true);setState("idle");
    }catch{setState("error");}finally{pending.current=false;}
  }
  async function retrieve(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(pending.current)return;
    if(!job){await lookup();return;}
    pending.current=true;setState("pending");
    try{
      const reply=await fetch("/api/admin/support/construction-copy",{method:"POST",cache:"no-store",
        headers:{"Content-Type":"application/json"},body:JSON.stringify({jobId:job,contactId:contact})});
      if(!reply.ok || reply.headers.get("content-type")?.split(";")[0]!=="image/webp")throw Error();
      const href=URL.createObjectURL(await reply.blob()),link=document.createElement("a");
      link.href=href;link.download="vastunord-construction.webp";link.click();window.setTimeout(()=>URL.revokeObjectURL(href),3000);
      setState("ready");
    }catch{setState("error");}finally{pending.current=false;}
  }
  return <details className="vn-report-ops"><summary id="vn-construction-copy">{en?"Private construction copy":"Privat kopi til byggevurdering"}</summary>
    <form onSubmit={retrieve} className="vn-report-construction"><p>{en?"Retrieve a copy for an enquiry with the image owner’s permission.":"Hent en kopi for en henvendelse med tillatelse fra bildeeieren."}</p>
      <label>{en?"Enquiry reference":"Henvendelsesreferanse"}<input required name="contactId" maxLength={80} disabled={state==="pending"} value={contact} onChange={e=>{setContact(e.target.value);setJob("");setJobs([]);setLooked(false);setState("idle");}}/></label>
      {jobs.length>0 && <label>{en?"Authorized render":"Godkjent bilde"}<select value={job} onChange={e=>setJob(e.target.value)}>{jobs.map(j=><option key={j}>{j}</option>)}</select></label>}
      {looked && !jobs.length && <p>{en?"No current image permission for this enquiry.":"Ingen aktiv bildetillatelse for denne henvendelsen."}</p>}
      <button disabled={state==="pending" || !contact}>{job?(en?"Download authorized copy":"Last ned godkjent kopi"):(en?"Find authorized images":"Finn godkjente bilder")}</button>
      <p role="status">{state==="ready"?(en?"Download started.":"Nedlastingen har startet."):state==="error"?(en?"Copy unavailable. Verify the references, owner permission and review status.":"Kopien er utilgjengelig. Kontroller referanser, tillatelse og status."):""}</p>
    </form></details>;
}
