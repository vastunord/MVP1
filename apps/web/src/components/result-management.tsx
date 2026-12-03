"use client";

import { useEffect, useRef, useState } from "react";

type Decision = "withdraw-publication" | "withdraw-processing";
type Grant = {renderId:string;expiresAt:string};

async function post(input:Record<string,unknown>,signal?:AbortSignal) {
  const response = await fetch("/api/studio/result-management",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input),cache:"no-store",signal,
  });
  if (!response.ok) throw new Error("Management request failed");
  return response.json();
}

export function ResultManagement({en}:{en:boolean}) {
  const token = useRef("");
  const [grant,setGrant] = useState<Grant|null>(null);
  const [ready,setReady] = useState(false);
  const [choice,setChoice] = useState<Decision|null>(null);
  const [confirmed,setConfirmed] = useState(false);
  const [recorded,setRecorded] = useState<Decision|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  useEffect(()=>{
    if (location.hash) {
      token.current=location.hash.slice(1);
      history.replaceState(null,"",location.pathname+location.search);
    }
    const pending = new AbortController();
    void post(token.current ? {action:"exchange",token:token.current} : {action:"read"},pending.signal)
      .then(data=>{
        if (!pending.signal.aborted) {
          token.current="";
          setGrant(data as Grant);
          setReady(true);
        }
      }).catch(()=>{if (!pending.signal.aborted) setReady(true);});
    return ()=>pending.abort();
  },[]);
  if (!ready) return <p role="status">{en ? "Opening the management link…" : "Åpner administrasjonslenken …"}</p>;
  if (!grant) return <p role="status">{en ? "This link may have expired or the image may have been removed. Open the original link in your email or contact VastuNord." : "Lenken kan ha utløpt, eller bildet kan være fjernet. Åpne den opprinnelige lenken i e-posten eller kontakt VastuNord."}</p>;
  const labels = en ? {"withdraw-publication":"Withdraw gallery permission","withdraw-processing":"Remove private access"}
    : {"withdraw-publication":"Trekk tilbake galleritillatelse","withdraw-processing":"Fjern privat tilgang"};
  const expiry = new Intl.DateTimeFormat(en ? "en-GB" : "nb-NO",{dateStyle:"long",timeStyle:"short",timeZone:"Europe/Oslo"}).format(new Date(grant.expiresAt));
  async function save(event:React.FormEvent) {
    event.preventDefault();
    if (!grant || !choice || !confirmed || busy) return;
    setBusy(true);
    setError(false);
    try {
      await post({action:choice,renderId:grant.renderId,confirmed});
      setRecorded(choice);
      setChoice(null);
      setConfirmed(false);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  return <>
    <p><strong>{en ? "Render ID" : "Bilde-ID"}</strong> {grant.renderId}</p>
    <p>{en ? "Private access expires" : "Privat tilgang utløper"} {expiry} (Oslo)</p>
    {recorded && <p role="status">{recorded==="withdraw-publication"
      ? (en ? "Gallery permission has been withdrawn. Private viewing is still available." : "Galleritillatelsen er trukket tilbake. Privat visning er fortsatt tilgjengelig.")
      : (en ? "Private access has been removed for this render." : "Privat tilgang er fjernet for dette bildet.")}</p>}
    {recorded!=="withdraw-processing" && <form onSubmit={save} className="vn-management-form">
      <fieldset disabled={busy}>
        <legend>{en ? "Choose what to change for this image" : "Velg hva du vil endre for dette bildet"}</legend>
        {(["withdraw-publication","withdraw-processing"] as const).map(decision=><label key={decision}>
          <input type="radio" name="management-decision" value={decision} checked={choice===decision}
            onChange={()=>{setChoice(decision);setConfirmed(false);setError(false);}}/>
          {labels[decision]}
        </label>)}
      </fieldset>
      {choice && <>
        <p>{choice==="withdraw-publication"
          ? (en ? "Withdraw any request to publish this render in the VastuNord gallery. The private file and access links remain available until their expiry." : "Trekk tilbake eventuell forespørsel om å publisere bildet i VastuNord-galleriet. Den private filen og tilgangslenkene forblir tilgjengelige til de utløper.")
          : (en ? "Private links for this render and any renders made from it stop working immediately. VastuNord removes their stored versions through the retention process. Other images in the batch stay available." : "Private lenker til dette bildet og bilder laget fra det slutter å virke med en gang. VastuNord fjerner de lagrede versjonene gjennom sletterutinen. Andre bilder i samme serie forblir tilgjengelige.")}</p>
        <label><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)} disabled={busy}/>
          {en ? "I confirm this change for the Render ID above." : "Jeg bekrefter endringen for bilde-ID-en over."}</label>
        <button type="submit" className="button" disabled={!confirmed || busy}>{en ? "Confirm change" : "Bekreft endring"}</button>
      </>}
      {error && <p role="status">{en ? "The change could not be recorded. Reopen the email link or contact us if the problem continues." : "Endringen kunne ikke registreres. Åpne lenken i e-posten på nytt, eller kontakt oss hvis problemet fortsetter."}</p>}
    </form>}
    <p>{en ? "Downloaded files, email attachments and saved previews remain with the recipient." : "Nedlastede filer, e-postvedlegg og lagrede forhåndsvisninger blir værende hos mottakeren."}</p>
  </>;
}
