"use client";
import {useRef,useState,type FormEvent} from "react";
import {
  defaultFilters,renderReportFields,renderReportFilters,renderReportGroups,reportStates,reportTabs,
  selectableRenderFields,visibleRenderFields,type RenderReportFilterName,type RenderReportRow,
  type ReportFilter,type ReportResult,type ReportTab,
} from "@/lib/report-explorer";

const words:Record<string,[string,string]>={newsletter:["Nyhetsbrev","Newsletter"],enquiries:["Henvendelser","Enquiries"],
  prana:["Prāṇa-samtaler","Prāṇa conversations"],activity:["Genereringer","Renders"],
  allowance:["Flere genereringer","More renders"],approved:["Godkjent","Approved"],recorded:["Registrert","Recorded"],
  confirmed:["Bekreftet","Confirmed"],pending:["Venter","Pending"],withdrawn:["Avmeldt","Unsubscribed"],open:["Åpen","Open"],resolved:["Løst","Resolved"],
  QUEUED:["I kø","Queued"],RUNNING:["Pågår","Running"],SUCCEEDED:["Fullført","Completed"],FAILED:["Mislykket","Failed"],CANCELLED:["Avbrutt","Cancelled"],
  UNCERTAIN:["Uavklart","Uncertain"],sending:["Sender","Sending"],retry:["Nytt forsøk","Retry scheduled"],accepted:["Akseptert","Accepted"],
  failed:["Mislykket","Failed"],ready:["Klar","Ready"],removed:["Fjernet","Removed"],restricted:["Begrenset","Restricted"],
  requested:["Forespurt","Requested"],published:["Publisert","Published"],expired:["Utløpt","Expired"],
  available:["Tilgjengelig","Available"],unavailable:["Utilgjengelig","Unavailable"],
  "missing-export":["Mangler eksport","Missing export"],"missing-master":["Mangler original","Missing master"],
  "retry pending":["Nytt forsøk","Retry pending"],primary:["Hovedbilde","Primary"],reference:["Referanse","Reference"],
  controlled:["Kontrollert","Controlled"],public:["Offentlig","Public"]};
const translate=(key:string,en:boolean)=>words[key]?.[en?1:0]??key;
const displayDate=(en:boolean)=>new Intl.DateTimeFormat(en?"en-GB":"nb-NO",{
  dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Oslo",
});
const filterLabels:Record<RenderReportFilterName,[string,string]>={
  delivery:["E-poststatus","Email status"],files:["Private filer","Private files"],
  expiry:["Tilgjengelighet","Availability"],publication:["Publisering og begrensning","Publication and restrictions"],
};

function RenderFiles({row,en}:{row:RenderReportRow;en:boolean}){
  const [status,setStatus]=useState<""|"loading"|"failed">("");
  async function download(master=false){
    setStatus("loading");
    try {
      const response=await fetch("/api/admin/support/"+(master?"construction-copy":"render-file"),{
        method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({jobId:row.renderId,...(master?{contactId:row.constructionContactId}:{})}),
      });
      if(!response.ok || response.headers.get("content-type")?.split(";")[0]!=="image/webp")throw Error();
      const url=URL.createObjectURL(await response.blob());
      const anchor=document.createElement("a");
      anchor.href=url;
      anchor.download="vastunord-"+row.renderId+(master?"-master":"-watermarked")+".webp";
      anchor.click();
      setTimeout(()=>URL.revokeObjectURL(url),3000);
      setStatus("");
    }catch{setStatus("failed");}
  }
  return <div className="vn-report-files">
    {row.exportStatus==="ready" && <button type="button" disabled={status==="loading"} onClick={()=>void download()}>
      {en?"Download watermarked":"Last ned med vannmerke"}</button>}
    {row.masterStatus==="ready" && (row.constructionContactId
      ? <button type="button" disabled={status==="loading"} onClick={()=>void download(true)}>
        {en?"Download unwatermarked":"Last ned uten vannmerke"}</button>
      : <a href="#vn-construction-copy">{en?"Unwatermarked copy · owner permission required":"Kopi uten vannmerke · krever tillatelse"}</a>)}
    {status==="failed" && <span role="status">{en?"File unavailable. Check retention and permissions.":"Filen er utilgjengelig. Kontroller oppbevaring og tillatelser."}</span>}
  </div>;
}

function RenderRows({en,rows,ascending}:{en:boolean;rows:RenderReportRow[];ascending:boolean}){
  const t=(nb:string,english:string)=>en?english:nb;
  const format=displayDate(en);
  const [columns,setColumns]=useState(visibleRenderFields);
  const [expanded,setExpanded]=useState<string[]>([]);
  const field=(name:typeof selectableRenderFields[number])=>renderReportFields.find(entry=>entry[0]===name)!;
  function cell(row:RenderReportRow,definition:typeof renderReportFields[number]){
    const [key,,,mode]=definition;
    const value=row[key];
    if(value===null || value===undefined || value==="")return <span className="vn-report-unavailable">{t("Ikke tilgjengelig","Not available")}</span>;
    if(mode==="date" && typeof value==="string" && Number.isFinite(Date.parse(value)))
      return <time dateTime={value} title={value}>{format.format(new Date(value))}</time>;
    if(mode==="micros" && typeof value==="number")return new Intl.NumberFormat(en?"en-GB":"nb-NO",{
      style:"currency",currency:"USD",maximumFractionDigits:6,
    }).format(value/1_000_000);
    if(key==="publicationState" && value==="withdrawn")return t("Trukket tilbake","Withdrawn");
    if(key==="qrVerified")return value==="true"?t("Verifisert","Verified"):t("Uverifisert","Unverified");
    return ["status","scope","masterStatus","exportStatus","deliveryStatus","publicationState","restriction"].includes(key)
      ? translate(String(value),en) : String(value);
  }
  return <>
    <details className="vn-report-column-picker">
      <summary>{t("Velg kolonner","Choose columns")}</summary>
      <fieldset>
        <label><input type="checkbox" checked disabled/> Render ID</label>
        {selectableRenderFields.map(key=><label key={key}><input type="checkbox" checked={columns.includes(key)} onChange={e=>{
          const checked=e.currentTarget.checked;
          setColumns(current=>selectableRenderFields.filter(name=>name===key ? checked : current.includes(name)));
        }}/>{field(key)[en?1:2]}</label>)}
      </fieldset>
    </details>
    <div className="vn-report-table vn-report-render-table" role="region" aria-label={t("Bildeoppføringer","Render records")} tabIndex={0}>
      <table><thead><tr>
        <th scope="col">Render ID</th>
        {columns.map(key=><th scope="col" key={key} aria-sort={key==="createdAt"?(ascending?"ascending":"descending"):undefined}>{field(key)[en?1:2]}</th>)}
      </tr></thead>
      <tbody>{rows.map(row=>{
        const open=expanded.includes(row.renderId), id="render-detail-"+row.renderId;
        return <RenderRow key={row.renderId} open={open} id={id}
          cells={columns.map(key=><td key={key}>{cell(row,field(key))}</td>)}
          renderId={row.renderId} buttonLabel={open?t("Skjul detaljer","Hide details"):t("Vis detaljer","View details")}
          toggle={()=>setExpanded(current=>open?current.filter(key=>key!==row.renderId):[...current,row.renderId])}>
          <section aria-label={t("Detaljer for bilde","Render details")} className="vn-report-render-details">
            <RenderFiles row={row} en={en}/>
            {(row.networkCustomers??0)>=8 && <p className="vn-report-badge">
              {t("Mange bekreftede adresser på dette nettverket. Undersøk aktiviteten før du godkjenner flere bilder.","Many verified addresses share this network. Review activity before approving more renders.")}
            </p>}
            {renderReportGroups.map(([english,norwegian,fields])=><section key={english}>
              <h4>{en?english:norwegian}</h4>
              <dl>{fields.map(definition=><div key={definition[0]}>
                <dt>{definition[en?1:2]}</dt><dd>{cell(row,definition)}</dd>
              </div>)}</dl>
            </section>)}
            {row.sources.length>0 && <section><h4>{t("Kildefiler","Source files")}</h4>
              <ol>{row.sources.map(source=><li key={source.assetId}><dl>
                <div><dt>{t("Fil-ID","Asset ID")}</dt><dd>{source.assetId}</dd></div>
                <div><dt>{t("Versjon","Version")}</dt><dd>{source.versionId??"—"}</dd></div>
                <div><dt>SHA-256</dt><dd>{source.sha256??"—"}</dd></div>
                <div><dt>{t("Rolle","Role")}</dt><dd>{translate(source.role,en)}</dd></div>
                <div><dt>{t("Rettighetsgrunnlag","Rights decision")}</dt><dd>{source.rights??"—"}</dd></div>
              </dl></li>)}</ol>
            </section>}
          </section>
        </RenderRow>;
      })}</tbody></table>
      {!rows.length&&<p>{t("Ingen oppføringer i dette utvalget.","No records match this selection.")}</p>}
    </div>
  </>;
}

function RenderRow({open,id,renderId,toggle,buttonLabel,cells,children}:{
  open:boolean;id:string;renderId:string;toggle:()=>void;buttonLabel:string;cells:React.ReactNode[];children:React.ReactNode;
}){
  return <><tr className="vn-render-record">
    <th scope="row"><code>{renderId}</code>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={toggle}>{buttonLabel}</button>
    </th>{cells}
  </tr><tr id={id} hidden={!open}><td colSpan={cells.length+1}>{open&&children}</td></tr></>;
}

export function ReportExplorer({en,initialFilter,initialResult}:{en:boolean;initialFilter:ReportFilter;initialResult:ReportResult}){
  const t=(nb:string,english:string)=>en?english:nb;
  const label=(key:string)=>translate(key,en);
  const [draft,setDraft]=useState(initialFilter),[filter,setFilter]=useState(initialFilter),[result,setResult]=useState(initialResult);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const pending=useRef(false);
  const format=displayDate(en);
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
  async function resolve(id:string, approve=false){
    if(pending.current)return;
    pending.current=true;setBusy(true);setError("");
    try{
      const res=await fetch("/api/admin/support",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,...(approve?{action:"approve-renders"}:{})})});
      if(!res.ok)throw Error();
    }catch{setError(t("Oppdateringen mislyktes.","Update failed."));return;}
    finally{pending.current=false;setBusy(false);}
    await fetchReport({...filter,page:1});
  }
  const descriptions:Record<ReportTab,string>={newsletter:t("Påmeldinger, bekreftelser og avmeldinger.","Subscriptions, confirmations and withdrawals."),
    enquiries:t("Meldinger fra kontaktskjemaet og status for oppfølging.","Messages from the contact form and their follow-up status."),
    prana:t("Samtaleaktivitet de siste 30 dagene og utdrag delt med support.","Conversation activity from the last 30 days and excerpts shared with support."),
    allowance:t("Godkjenn fem ekstra genereringer eller avslutt forespørselen.","Approve five more renders or close the request."),
    activity:t("Ett treff per bilde. Datoer vises i tidssonen Europe/Oslo.","One record per generated image. Dates use the Europe/Oslo timezone.")};
  return <section id="explore-reports" className="vn-report-browser" aria-busy={busy}>
    <div className="vn-report-title"><h2>{t("Utforsk rapporter","Explore reports")}</h2>
      <button type="button" disabled={busy} onClick={()=>void fetchReport(filter)}>↻ {t("Oppdater","Refresh")}</button></div>
    <nav className="vn-report-tabs" aria-label={t("Rapportvalg","Report selection")}>{reportTabs.map(tab=>
      <button type="button" key={tab} aria-pressed={filter.tab===tab} disabled={busy} onClick={()=>void fetchReport({...defaultFilters,tab})}>{label(tab)}</button>)}</nav>
    <div className="vn-report-surface">
      <div className="vn-report-title"><div><h3>{label(filter.tab)}</h3><p>{descriptions[filter.tab]}</p></div>
        <button type="button" disabled={busy || result.filtered===0} onClick={()=>void fetchReport(filter,true)}>{t("Eksporter CSV","Export CSV")} ↓</button></div>
      <div className="vn-report-kpis">{[[t("Alle oppføringer","All records"),result.total],[t("Filtrerte treff","Filtered results"),result.filtered],[t("Siste 7 dager","Last 7 days"),result.weekly]].map(([name,n])=><div key={name}><span>{name}</span><strong>{n}</strong></div>)}</div>
      <form className="vn-report-filters" onSubmit={submit}>
        <label>{filter.tab==="activity"?t("Bilde-ID, kunde-ID, e-post eller nettverk","Render ID, customer ID, email or network"):t("Søk","Search")}
          <input type="search" value={draft.search} maxLength={filter.tab==="activity"?254:120} onChange={e=>setDraft({...draft,search:e.target.value})}/></label>
        <label>Status<select value={draft.state} onChange={e=>setDraft({...draft,state:e.target.value})}><option value="">{t("Alle","All")}</option>
          {reportStates[filter.tab].map(state=><option key={state} value={state}>{label(state)}</option>)}</select></label>
        <label>{t("Fra dato","From")}<input type="date" max={draft.to||undefined} value={draft.from} onChange={e=>setDraft({...draft,from:e.target.value})}/></label>
        <label>{t("Til dato","To")}<input type="date" min={draft.from||undefined} value={draft.to} onChange={e=>setDraft({...draft,to:e.target.value})}/></label>
        <label>{t("Rekkefølge","Order")}<select value={draft.ascending?"asc":"desc"} onChange={e=>setDraft({...draft,ascending:e.target.value==="asc"})}>
          <option value="desc">{t("Nyeste først","Newest first")}</option><option value="asc">{t("Eldste først","Oldest first")}</option></select></label>
        {filter.tab==="activity" && <details className="vn-report-extra-filters">
          <summary>{t("Flere bildefiltre","More render filters")}</summary>
          <div>
            <label>{t("Anker-ID eller forespørsels-ID","Batch anchor or Request ID")}<input maxLength={100} value={draft.batch}
              onChange={e=>setDraft({...draft,batch:e.target.value})}/></label>
            <label>{t("Opphavets bilde-ID","Parent Render ID")}<input maxLength={100} value={draft.parent}
              onChange={e=>setDraft({...draft,parent:e.target.value})}/></label>
            {(Object.keys(renderReportFilters) as RenderReportFilterName[]).map(key=><label key={key}>{filterLabels[key][en?1:0]}
              <select value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}>
                <option value="">{t("Alle","All")}</option>{renderReportFilters[key].map(value=><option value={value} key={value}>
                  {key==="publication" && value==="withdrawn"?t("Trukket tilbake","Withdrawn"):label(value)}
                </option>)}
              </select>
            </label>)}
          </div>
        </details>}
        <button disabled={busy}>{t("Vis treff","Apply")}</button><button type="button" disabled={busy} onClick={()=>void fetchReport({...defaultFilters,tab:filter.tab})}>{t("Nullstill","Clear")}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result.kind==="renders" ? <RenderRows key={JSON.stringify(filter)} en={en} rows={result.rows} ascending={filter.ascending}/> :
      <div className="vn-report-table" role="region" aria-label={label(filter.tab)} tabIndex={0}><table><thead><tr>
        <th>{t("Oppføring","Record")}</th><th>Status</th><th>{t("Detaljer","Details")}</th><th>{t("Dato, Oslo","Date, Oslo")}</th></tr></thead>
        <tbody>{result.rows.map(r=><tr key={r.id}><td><strong>{r.name}</strong>{r.email && r.name!==r.email && <small>{r.email}</small>}{r.customerId&&<small>{r.customerId}</small>}</td>
          <td><span className="vn-report-badge">{label(r.status)}</span></td><td><details key={filter.tab+r.id}><summary>{t("Vis detaljer","View details")}</summary>
            <p>{r.turns===undefined || r.turns===null ? label(r.detail) : r.turns+" "+t("svar","replies")}</p><small>{r.id}{r.locale?" · "+r.locale:""}</small>
            {filter.tab==="allowance" && r.status==="open" && <button type="button" disabled={busy} onClick={()=>void resolve(r.id,true)}>{t("Godkjenn fem til","Approve five more")}</button>}
            {(filter.tab==="enquiries"||filter.tab==="prana"||filter.tab==="allowance")&&r.status==="open" && <button type="button" disabled={busy} onClick={()=>void resolve(r.id)}>{t("Marker som løst","Mark resolved")}</button>}
          </details></td><td><time dateTime={r.at}>{format.format(new Date(r.at))}</time></td></tr>)}</tbody></table>
        {!result.rows.length&&<p>{t("Ingen oppføringer i dette utvalget.","No records match this selection.")}</p>}</div>}
      <div className="vn-report-title vn-report-pagination"><span>{t("Side","Page")} {result.page} / {result.pages}</span><div>
        <button disabled={busy||result.page<=1} onClick={()=>void fetchReport({...filter,page:result.page-1})}>{t("Forrige","Previous")}</button>
        <button disabled={busy||result.page>=result.pages} onClick={()=>void fetchReport({...filter,page:result.page+1})}>{t("Neste","Next")}</button></div></div>
      <small>{t("CSV inneholder opptil 250 filtrerte oppføringer. Behandle eksport som fortrolig.","CSV contains up to 250 filtered records. Treat exports as confidential.")}</small>
    </div>
  </section>;
}
