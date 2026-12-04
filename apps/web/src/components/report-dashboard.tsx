"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import type {ReportDashboardData} from "@/lib/report-dashboard";

export function ReportDashboard({en,initial}:{en:boolean;initial:ReportDashboardData|null}) {
  const t=(nb:string,english:string)=>en?english:nb;
  const number=new Intl.NumberFormat(en?"en-GB":"nb-NO");
  const dayName=new Intl.DateTimeFormat(en?"en-GB":"nb-NO",{weekday:"short",timeZone:"UTC"});
  const formattedTime=new Intl.DateTimeFormat(en?"en-GB":"nb-NO",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Oslo"});
  const [data,setData]=useState(initial);
  const [error,setError]=useState(false);
  const [refreshing,setRefreshing]=useState(false);
  const cursor=useRef(initial?.asOf);
  const refresh=useRef<()=>void>(()=>{});
  useEffect(()=>{
    const session=new AbortController();
    let working=false;
    async function update(){
      if (working || document.hidden || session.signal.aborted) return;
      working=true;setRefreshing(true);
      const since=cursor.current;
      try {
        const response=await fetch("/api/admin/support/dashboard"+(since?"?"+new URLSearchParams({since}):""),{signal:session.signal,cache:"no-store"});
        if (!response.ok) throw Error();
        const next:ReportDashboardData=await response.json();
        if (session.signal.aborted || since!==cursor.current) return;
        cursor.current ??= next.asOf;
        setData(next);setError(false);
      } catch {if (!session.signal.aborted) setError(true);}
      finally {working=false;if (!session.signal.aborted) setRefreshing(false);}
    }
    const timer=window.setInterval(update,60_000);
    const onVisible=()=>{if (!document.hidden) void update();};
    refresh.current=()=>void update();
    document.addEventListener("visibilitychange",onVisible);
    return ()=>{
      session.abort();window.clearInterval(timer);
      document.removeEventListener("visibilitychange",onVisible);
    };
  },[]);
  const enquiries=data?.newEnquiries??0;
  const renders=data?.newRenders??0;
  const subscribers=data?.newSubscribers??0;
  const allowance=data?.newAllowanceRequests??0;
  const totalNew=enquiries+renders+subscribers+allowance;
  const max=Math.max(1,...(data?.days.flatMap(day=>[day.enquiries,day.renders])??[]));
  const reportUrl=(tab:string)=>"?"+new URLSearchParams({lang:en?"en":"nb",tab});
  return <section className="vn-report-dashboard" aria-labelledby="report-dashboard-title">
    <header className="vn-report-title"><div>
      <h2 id="report-dashboard-title">{t("Oversikt","Overview")}</h2>
      <p>{t("Henvendelser og Studio · Europe/Oslo","Enquiries and Studio · Europe/Oslo")}</p>
    </div><button type="button" disabled={refreshing} onClick={()=>refresh.current()}>{t("Oppdater oversikten","Refresh dashboard")}</button></header>
    {error && <p role="status">{t("Kunne ikke oppdatere. Eventuelle tall er fra siste vellykkede oppdatering.","Refresh unavailable. Any figures shown are from the last successful update.")}</p>}
    {data ? <>
      <dl className="vn-dashboard-metrics">
        {[
          [t("Åpne henvendelser","Open enquiries"),data.openEnquiries,t("Venter på oppfølging","Awaiting follow-up")],
          [t("Aktive genereringer","Active renders"),data.activeRenders,t("I kø eller pågår","Queued or running")],
          [t("Fullførte bilder","Completed images"),data.completedRenders,t("Opprettet siste 7 kalenderdager","Created in the last 7 calendar days")],
          [t("Stansede genereringer","Stopped renders"),data.stoppedRenders,t("Mislyktes eller avbrutt · 7 dager","Failed or cancelled · 7 days")],
          [t("Prāṇa-samtaler","Prāṇa conversations"),data.pranaConversations,t("Registrert siste 30 dager","Recorded in the last 30 days")],
        ].map(([label,value,detail])=><div key={label}><dt>{label}</dt><dd>{number.format(Number(value))}</dd><small>{detail}</small></div>)}
      </dl>
      <div className="vn-dashboard-grid">
        <section className="vn-dashboard-chart" aria-labelledby="report-trends-title">
          <h3 id="report-trends-title">{t("Aktivitet siste 7 dager","Activity over 7 days")}</h3>
          <p>{t("Nye henvendelser og genereringer per kalenderdag","New enquiries and render requests per calendar day")}</p>
          <div className="vn-dashboard-legend" aria-hidden="true"><span>{t("Henvendelser","Enquiries")}</span><span>{t("Genereringer","Renders")}</span></div>
          <div className="vn-dashboard-bars" aria-hidden="true">{data.days.map(day=><div key={day.day}>
            <div><i style={{height:day.enquiries/max*100+"%"}}/><i style={{height:day.renders/max*100+"%"}}/></div>
            <small>{dayName.format(new Date(day.day+"T00:00:00Z"))}</small>
          </div>)}</div>
          <details><summary>{t("Se daglige tall","View daily counts")}</summary><table>
            <thead><tr><th scope="col">{t("Dato","Date")}</th><th scope="col">{t("Henvendelser","Enquiries")}</th><th scope="col">{t("Bilder","Renders")}</th></tr></thead>
            <tbody>{data.days.map(day=><tr key={day.day}><th scope="row"><time dateTime={day.day}>{day.day}</time></th><td>{number.format(day.enquiries)}</td><td>{number.format(day.renders)}</td></tr>)}</tbody>
          </table></details>
        </section>
        <section className="vn-dashboard-inbox" aria-labelledby="report-new-title">
          <h3 id="report-new-title">{t("Nye oppføringer","New items")}</h3>
          <p role="status">{totalNew>0 ? t(`${number.format(totalNew)} nye siden du åpnet eller sist kvitterte.`,`${number.format(totalNew)} new since you opened the report or last marked items as seen.`)
            : t("Ingen nye oppføringer siden du åpnet eller sist kvitterte.","No new items since you opened the report or last marked items as seen.")}</p>
          <Link href={reportUrl("enquiries")}>{t("Henvendelser","Enquiries")}<strong>{number.format(enquiries)}</strong></Link>
          <Link href={reportUrl("activity")}>{t("Studioaktivitet","Studio activity")}<strong>{number.format(renders)}</strong></Link>
          <Link href={reportUrl("allowance")}>{t("Forespørsler om flere bilder","Requests for more renders")}<strong>{number.format(allowance)}</strong></Link>
          <Link href={reportUrl("newsletter")}>{t("Bekreftede påmeldinger","Confirmed subscriptions")}<strong>{number.format(subscribers)}</strong></Link>
          {totalNew>0&&<button type="button" onClick={()=>{cursor.current=data.asOf;setData({...data,newEnquiries:0,newRenders:0,newSubscribers:0,newAllowanceRequests:0});}}>{t("Marker som sett","Mark as seen")}</button>}
          <small>{t("Sist oppdatert","Last updated")} <time dateTime={data.asOf}>{formattedTime.format(new Date(data.asOf))}</time> · {t("Oppdateres hvert minutt mens fanen er synlig","Refreshes every minute while this tab is visible")}</small>
        </section>
      </div>
    </>:<p>{t("Oversikten er midlertidig utilgjengelig. Du kan fortsatt åpne rapportene.","Dashboard is temporarily unavailable. The reports below are still accessible.")}</p>}
  </section>;
}
