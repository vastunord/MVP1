"use client";
import {useRef,useState,type FormEvent} from "react";
import {defaultFilters,reportStates,reportTabs,type ReportFilter,type ReportResult,type ReportTab} from "@/lib/report-explorer";

const words:Record<string,[string,string]>={newsletter:["Nyhetsbrev","Newsletter"],enquiries:["Henvendelser","Enquiries"],
  prana:["Delte Prana-samtaler","Shared Prana conversations"],activity:["Studioaktivitet","Studio activity"],transactions:["Transaksjoner","Transactions"],
  confirmed:["Bekreftet","Confirmed"],pending:["Venter","Pending"],withdrawn:["Avmeldt","Unsubscribed"],open:["Åpen","Open"],resolved:["Løst","Resolved"],
  QUEUED:["I kø","Queued"],RUNNING:["Pågår","Running"],SUCCEEDED:["Fullført","Completed"],FAILED:["Mislykket","Failed"],CANCELLED:["Avbrutt","Cancelled"],
  PAID:["Betalt","Paid"],PENDING:["Venter","Pending"],REFUNDED:["Refundert","Refunded"],PARTIAL_REFUND:["Delvis refundert","Partially refunded"],
  account:["Konto","Account"],guest:["Gjest","Guest"]};

export function ReportExplorer({en,initialFilter,initialResult}:{en:boolean;initialFilter:ReportFilter;initialResult:ReportResult}){
  const t=(nb:string,english:string)=>en?english:nb;
  const label=(key:string)=>words[key]?.[en?1:0]??key;
  const [draft,setDraft]=useState(initialFilter),[filter,setFilter]=useState(initialFilter),[result,setResult]=useState(initialResult);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const pending=useRef(false);
  const format=new Intl.DateTimeFormat(en?"en-GB":"nb-NO",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Oslo"});
  async function fetchReport(next:ReportFilter,exporting=false){
    if(pending.current)return;
    pending.current=true;setBusy(true);setError("");
    try{
      const reply=await fetch("/api/admin/support/report",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...next,...(exporting?{format:"csv"}:{})})});
      if(!reply.ok)throw Error();
      if(exporting){
        const url=URL.createObjectURL(await reply.blob()), anchor=document.createElement("a");
        anchor.href=url;anchor.download="vastunord-"+next.tab+".csv";anchor.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
      }else{const output:ReportResult=await reply.json();setResult(output);setFilter(next);setDraft(next);}
    }catch{setError(t("Rapporten kunne ikke lastes. Prøv igjen eller logg inn på nytt.","The report could not be loaded. Retry or sign in again."));}
    finally{pending.current=false;setBusy(false);}
  }
  function submit(event:FormEvent){event.preventDefault();void fetchReport({...draft,page:1});}
  async function resolve(id:string){
    if(pending.current)return;
    pending.current=true;setBusy(true);setError("");
    try{
      const res=await fetch("/api/admin/support",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
      if(!res.ok)throw Error();
    }catch{setError(t("Oppdateringen mislyktes.","Update failed."));return;}
    finally{pending.current=false;setBusy(false);}
    await fetchReport({...filter,page:1});
  }
  const descriptions:Record<ReportTab,string>={newsletter:t("Påmeldinger, bekreftelser og avmeldinger.","Subscriptions, confirmations and withdrawals."),
    enquiries:t("Meldinger fra kontaktskjemaet og status for oppfølging.","Messages from the contact form and their follow-up status."),
    prana:t("Bare samtaleutdrag som brukere selv har delt med support.","Only excerpts people explicitly shared with support."),
    activity:t("Registrerte jobber i Studio og tilhørende utfall.","Recorded Studio jobs and their outcomes."),
    transactions:t("Registrerte betalinger og perioder. Ingen betalingshandlinger utføres her.","Recorded charges and billing periods. This view is read-only.")};
  return <section className="vn-report-browser" aria-busy={busy}>
    <div className="vn-report-title"><h2>{t("Utforsk rapporter","Explore reports")}</h2>
      <button type="button" disabled={busy} onClick={()=>void fetchReport(filter)}>↻ {t("Oppdater","Refresh")}</button></div>
    <nav className="vn-report-tabs" aria-label={t("Rapportvalg","Report selection")}>{reportTabs.map(tab=>
      <button type="button" key={tab} aria-pressed={filter.tab===tab} disabled={busy} onClick={()=>void fetchReport({...defaultFilters,tab})}>{label(tab)}</button>)}</nav>
    <div className="vn-report-surface">
      <div className="vn-report-title"><div><h3>{label(filter.tab)}</h3><p>{descriptions[filter.tab]}</p></div>
        <button type="button" disabled={busy || result.filtered===0} onClick={()=>void fetchReport(filter,true)}>{t("Eksporter CSV","Export CSV")} ↓</button></div>
      <div className="vn-report-kpis">{[[t("Alle oppføringer","All records"),result.total],[t("Filtrerte treff","Filtered results"),result.filtered],[t("Siste 7 dager","Last 7 days"),result.weekly]].map(([name,n])=><div key={name}><span>{name}</span><strong>{n}</strong></div>)}</div>
      <form className="vn-report-filters" onSubmit={submit}>
        <label>{t("Søk","Search")}<input type="search" value={draft.search} maxLength={120} onChange={e=>setDraft({...draft,search:e.target.value})}/></label>
        <label>Status<select value={draft.state} onChange={e=>setDraft({...draft,state:e.target.value})}><option value="">{t("Alle","All")}</option>
          {reportStates[filter.tab].map(state=><option key={state} value={state}>{label(state)}</option>)}</select></label>
        <label>{t("Fra dato","From")}<input type="date" max={draft.to||undefined} value={draft.from} onChange={e=>setDraft({...draft,from:e.target.value})}/></label>
        <label>{t("Til dato","To")}<input type="date" min={draft.from||undefined} value={draft.to} onChange={e=>setDraft({...draft,to:e.target.value})}/></label>
        <label>{t("Rekkefølge","Order")}<select value={draft.ascending?"asc":"desc"} onChange={e=>setDraft({...draft,ascending:e.target.value==="asc"})}>
          <option value="desc">{t("Nyeste først","Newest first")}</option><option value="asc">{t("Eldste først","Oldest first")}</option></select></label>
        <button disabled={busy}>{t("Vis treff","Apply")}</button><button type="button" disabled={busy} onClick={()=>void fetchReport({...defaultFilters,tab:filter.tab})}>{t("Nullstill","Clear")}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div className="vn-report-table" role="region" aria-label={label(filter.tab)} tabIndex={0}><table><thead><tr>
        <th>{t("Oppføring","Record")}</th><th>Status</th><th>{t("Detaljer","Details")}</th><th>{t("Dato, Oslo","Date, Oslo")}</th></tr></thead>
        <tbody>{result.rows.map(r=><tr key={r.id}><td><strong>{r.name}</strong>{r.email && r.name!==r.email && <small>{r.email}</small>}</td>
          <td><span className="vn-report-badge">{label(r.status)}</span></td><td><details key={filter.tab+r.id}><summary>{t("Vis detaljer","View details")}</summary>
            <p>{label(r.detail)}</p><small>{r.id}{r.locale?" · "+r.locale:""}</small>
            {(filter.tab==="enquiries"||filter.tab==="prana")&&r.status==="open" && <button type="button" disabled={busy} onClick={()=>void resolve(r.id)}>{t("Marker som løst","Mark resolved")}</button>}
          </details></td><td><time dateTime={r.at}>{format.format(new Date(r.at))}</time></td></tr>)}</tbody></table>
        {!result.rows.length&&<p>{t("Ingen oppføringer i dette utvalget.","No records match this selection.")}</p>}</div>
      <div className="vn-report-title vn-report-pagination"><span>{t("Side","Page")} {result.page} / {result.pages}</span><div>
        <button disabled={busy||result.page<=1} onClick={()=>void fetchReport({...filter,page:result.page-1})}>{t("Forrige","Previous")}</button>
        <button disabled={busy||result.page>=result.pages} onClick={()=>void fetchReport({...filter,page:result.page+1})}>{t("Neste","Next")}</button></div></div>
      <small>{t("CSV inneholder opptil 250 filtrerte oppføringer. Behandle eksport som fortrolig.","CSV contains up to 250 filtered records. Treat exports as confidential.")}</small>
    </div>
  </section>;
}
