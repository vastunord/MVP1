import {headers} from "next/headers";
import {notFound,redirect} from "next/navigation";
import Link from "next/link";
import {savedLocale} from "@/lib/locale-server";
import {publicHref} from "@/lib/i18n";
import {defaultFilters,reportTabs,type ReportTab} from "@/lib/report-explorer";
import {adminContext,operationsSummary,reportCounts,writeSupportAudit} from "@/server/support-admin";
import {readReport} from "@/server/report-explorer";
import {ReportExplorer} from "@/components/report-explorer";
import {SupportSummary} from "@/components/support-summary";
import {readStudioExposure, studioDailyCapMicrousd} from "@/server/studio-daily-cost";
import {StudioDispatchControl} from "@/components/studio-dispatch-control";
import {guestRightsAction} from "@/server/studio-guest-rights";
import {guestDispatchPaused} from "@/server/studio-batches";
import {guestActivation} from "@/server/studio-activation";
import {galleryWatermarkPolicy} from "@/lib/render-output-policy";
import {initialFreeRenderLimit,maxRenderInputs,maxRenderBatch} from "@/lib/render-entitlement";
import {studioVerificationStatus} from "@/server/studio-challenge";
import {productionStore} from "@/server/production-target";
import {ReportConstruction} from "@/components/report-construction";
import {ReportDashboard} from "@/components/report-dashboard";
import {readReportDashboard} from "@/server/report-dashboard";
import "@/components/reports.css";

export const dynamic="force-dynamic";
export const metadata={title:{absolute:"VastuNord · Reporting"},robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default async function ContactReports({searchParams}:{searchParams:Promise<{lang?:string;tab?:string;state?:string}>}){
  const q=await searchParams, locale=q.lang==="en"?"en":q.lang==="nb"?"nb-NO":await savedLocale(), en=locale==="en";
  const ctx=await adminContext(new Request("https://vastunord-web.vercel.app/admin/contacts",{headers:await headers()}));
  if(ctx.response){
    if(ctx.response.status===401)redirect(publicHref("/login?returnTo=%2Fadmin%2Fcontacts",locale));
    if(ctx.response.status===403)notFound();
    throw Error("Reporting is unavailable");
  }
  try{
    const tab=reportTabs.includes(q.tab as ReportTab)?q.tab as ReportTab:"activity";
    const filter={...defaultFilters,tab,state:tab==="enquiries" && q.state==="resolved"?"resolved":""};
    const [report,ops,activity,grants]=await ctx.db.$transaction(async tx=>{
      await writeSupportAudit(tx,ctx.userId,ctx.workspaceId,"report.opened",filter.tab);
      return Promise.all([readReport(tx,filter),operationsSummary(tx),reportCounts(tx,"activity"),
        tx.consentGrant.findMany({where:{state:"GRANTED"},orderBy:{grantedAt:"desc"},take:10,select:{id:true,channel:true,policyVersion:true}})]);
    });
    const capacity = await ctx.db.$transaction(tx => readStudioExposure(tx)).catch(() => null);
    const dashboard = await readReportDashboard(ctx.db).catch(() => null);
    const [guestReports,rights]=await Promise.all([
      ctx.db.renderJob.findMany({where:{guestAttempt:{isNot:null},submissionSettings:{path:["outputPolicy"],equals:galleryWatermarkPolicy}},
        orderBy:{createdAt:"desc"},take:15,select:{id:true,outputAssetId:true,state:true,providerJobId:true,createdAt:true,
          retailAttempt:{select:{state:true,reservedMicrousd:true,settledMicrousd:true}}}}).catch(()=>[]),
      ctx.db.auditEvent.findMany({where:{action:guestRightsAction},orderBy:{occurredAt:"desc"},take:15,
        select:{id:true,targetId:true,metadata:true,occurredAt:true}}).catch(()=>[]),
    ]);
    const activation=guestActivation();
    const dispatchPaused=await guestDispatchPaused(ctx.db).catch(()=>null);
    const verification = studioVerificationStatus(process.env);
    const mailbox = Object.values(verification).every(Boolean);
    const intake = mailbox && process.env.VN_STUDIO_PRIVATE_INTAKE === "true" && process.env.BLOB_STORE_ID === productionStore;
    const yesNo = (value:boolean) => value ? (en ? "Yes" : "Ja") : (en ? "No" : "Nei");
    const dollars = (micro: bigint | number) => new Intl.NumberFormat(en ? "en-GB" : "nb-NO",
      {style:"currency",currency:"USD",maximumFractionDigits:6}).format(Number(micro) / 1000000);
    const operationalReports=Object.fromEntries(Object.entries(ops).filter(([name])=>!["pendingPayments","failedPayments"].includes(name)));
    const metricLabels:Record<string,string>=en?
      {newEnquiries:"Open enquiries",notificationUnconfirmed:"Unconfirmed notifications",failedRenders:"Failed renders",openPermissions:"Active sharing permissions",pendingPayments:"Pending payments",failedPayments:"Failed payments",uncertainAttempts:"Uncertain test attempts",unresolvedRetail:"Uncertain supplier attempts",newAccounts30d:"New accounts · 30 days",renderJobs30d:"Studio jobs · 30 days",guestJobs30d:"Guest jobs · 30 days",guestEmailDeliveries30d:"Guest deliveries · 30 days"}:
      {newEnquiries:"Åpne henvendelser",notificationUnconfirmed:"Ubekreftede varsler",failedRenders:"Mislykkede visualiseringer",openPermissions:"Aktive delingstillatelser",pendingPayments:"Ventende betalinger",failedPayments:"Mislykkede betalinger",uncertainAttempts:"Uavklarte testforsøk",unresolvedRetail:"Uavklarte leverandørforsøk",newAccounts30d:"Nye kontoer · 30 dager",renderJobs30d:"Studiojobber · 30 dager",guestJobs30d:"Gjestejobber · 30 dager",guestEmailDeliveries30d:"Gjesteresultater sendt · 30 dager"};
    return <main id="main" className="vn-reports"><div className="vn-reports-wrap"><Link href={en?"/en":"/"}>← {en?"Back to website":"Tilbake til nettstedet"}</Link>
      <header className="vn-report-top"><div><p>VastuNord / {en?"Private administration":"Privat administrasjon"}</p><h1>{en?"Customer reporting":"Kunderapporter"}</h1>
        <span>{en?"People, enquiries and Studio activity in one workspace.":"Personer, henvendelser og Studioaktivitet samlet på ett sted."}</span></div>
        <nav aria-label={en?"Report shortcuts":"Rapportsnarveier"}>
          <a href="#explore-reports">{en?"Explore reports":"Utforsk rapporter"}</a>
          <Link href={"?"+new URLSearchParams({lang:en?"nb":"en",tab})} hrefLang={en?"nb":"en"}>{en?"Norsk":"English"}</Link>
        </nav></header>
      <ReportDashboard key={locale+tab} initial={dashboard} en={en}/>
      <ReportExplorer key={locale+filter.tab+filter.state} en={en} initialFilter={filter} initialResult={report}/>
      <details className="vn-report-ops"><summary>{en ? "Free Studio controls and daily budget" : "Kontroller og dagsbudsjett for gratis Studio"}</summary>
        <p>{activation?.mode==="public" ? (en?"Public guest submissions enabled.":"Gjesteinnsending er aktivert.") :
          activation?.mode==="controlled" ? (en?"Controlled mailbox testing only.":"Kun kontrollert e-posttesting.") :
          (en?"New render requests are paused.":"Nye genereringer er stanset.")}</p>
        {dispatchPaused!==null && <StudioDispatchControl en={en} initial={dispatchPaused}/>}
        <dl>
          <div><dt>{en?"Input images per batch":"Bildefiler per forespørsel"}</dt><dd>{maxRenderInputs}</dd></div>
          <div><dt>{en?"Initial free renders per verified email":"Innledende gratis genereringer per bekreftet e-post"}</dt><dd>{initialFreeRenderLimit}</dd></div>
          <div><dt>{en?"Maximum batch size":"Største generering"}</dt><dd>{maxRenderBatch}</dd></div>
          <div><dt>{en ? "Company daily cap" : "Selskapets dagsgrense"}</dt><dd>{dollars(studioDailyCapMicrousd)}</dd></div>
          <div><dt>{en ? "Mailbox verification available" : "E-postbekreftelse tilgjengelig"}</dt><dd>{yesNo(mailbox)}</dd></div>
          <div><dt>{en ? "Turnstile configured" : "Turnstile konfigurert"}</dt><dd>{yesNo(verification.captcha)}</dd></div>
          <div><dt>{en ? "Private intake available" : "Privat opplasting tilgjengelig"}</dt><dd>{yesNo(intake)}</dd></div>
          {capacity && <>
            <div><dt>{en ? "Settled exposure for this Oslo day" : "Avregnet beløp for dette Oslo-døgnet"}</dt><dd>{dollars(capacity.settled)}</dd></div>
            <div><dt>{en ? "Open reservations and uncertain costs" : "Åpne reservasjoner og uavklarte kostnader"}</dt><dd>{dollars(capacity.held)}</dd></div>
            <div><dt>{en ? "Of which carried from earlier days" : "Herav overført fra tidligere døgn"}</dt><dd>{dollars(capacity.earlier)}</dd></div>
            <div><dt>{en ? "Remaining daily budget" : "Gjenværende dagsbudsjett"}</dt><dd>{dollars(capacity.overrun ? 0 : Math.max(0,studioDailyCapMicrousd-Number(capacity.exposure)))}</dd></div>
            <div><dt>{en ? "Supplier charge exceeded a reservation" : "Leverandørkostnad har overskredet en reservasjon"}</dt><dd>{yesNo(capacity.overrun)}</dd></div>
          </>}
        </dl>
        {!capacity && <p>{en ? "Budget figures are unavailable." : "Budsjettallene er utilgjengelige."}</p>}
        {guestReports.length>0 && <><h3>{en?"Recent guest output units":"Nyeste gjestebilder"}</h3>
          <ul>{guestReports.map(job=><li key={job.id}>{job.state} · {job.id} · {job.providerJobId ?? "—"}
            {job.retailAttempt && <> · {job.retailAttempt.state} · {dollars(job.retailAttempt.settledMicrousd ?? job.retailAttempt.reservedMicrousd)}</>}</li>)}</ul></>}
        {rights.length>0 && <><h3>{en?"Guest image rights activity":"Rettigheter for gjestebilder"}</h3>
          <ul>{rights.map(entry=><li key={entry.id}>{entry.targetId} · {(entry.metadata as {decision?:string}).decision}</li>)}</ul></>}
        <p>{en ? "New private results expire after 30 days. Unused source uploads expire after 24 hours. Storage holds can defer physical deletion." : "Nye private resultater utløper etter 30 dager. Ubrukte opplastinger utløper etter 24 timer. Slettebegrensninger kan utsette fysisk sletting."}</p>
      </details>
      <details className="vn-report-ops"><summary>{en?"Prāṇa operations summary":"Driftssammendrag med Prāṇa"}</summary><SupportSummary en={en}/></details>
      <details className="vn-report-ops"><summary>{en?"Operations and permissions":"Drift og tillatelser"}</summary>
        <dl>{Object.entries({...operationalReports,...activity}).map(([key,n])=><div key={key}><dt>{metricLabels[key]||key.replace(/^tool\./,"").replaceAll("-"," ")}</dt><dd>{n}</dd></div>)}</dl>
        <a href="/api/admin/support" download>{en?"Download operations CSV":"Last ned driftstall som CSV"}</a>
        <h3>{en?"Recent sharing permissions":"Nyeste delingstillatelser"}</h3>
        {grants.length?<ul>{grants.map(g=><li key={g.id}>{g.channel} · {g.policyVersion} · {g.id}</li>)}</ul>:<p>{en?"No active grants.":"Ingen aktive tillatelser."}</p>}
      </details><ReportConstruction en={en}/>
    </div></main>;
  }finally{await ctx.db.$disconnect();}
}
