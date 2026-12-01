"use client";
import {useRef,useState} from "react";

export function SupportSummary({en}:{en:boolean}) {
  const [state,setState]=useState<"idle"|"working"|"error"|"limited">("idle");
  const [summary,setSummary]=useState("");
  const inFlight=useRef(false);
  async function summarize() {
    if(inFlight.current) return;
    inFlight.current=true;setState("working");setSummary("");
    try {
      const result=await fetch("/api/admin/support/summary",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({language:en?"en":"nb-NO"})});
      if(result.status===429){setState("limited");return;}
      const body=await result.json();
      if(!result.ok || typeof body.summary!=="string") throw Error();
      setSummary(body.summary);setState("idle");
    } catch{setState("error");} finally{inFlight.current=false;}
  }
  return <div className="vn-admin-summary"><p>{en?"Prana receives aggregate counts only.":"Prana mottar bare samlede tall."}</p>
    <button type="button" className="mk-action" disabled={state==="working"} onClick={summarize}>{state==="working"?(en?"Summarizing…":"Oppsummerer …"):(en?"Summarize with Prana":"Oppsummer med Prana")}</button>
    <p role="status">{summary || (state==="limited"?(en?"Summary limit reached. Try later.":"Grensen er nådd. Prøv senere."):state==="error"?(en?"Summary unavailable. Your reports are still accessible.":"Oppsummeringen er utilgjengelig. Rapportene kan fortsatt åpnes."):"")}</p></div>;
}
