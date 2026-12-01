import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import { savedLocale } from "@/lib/locale-server";
import { isReceiptId } from "@/lib/support";
import { adminContext, operationsSummary, reportCounts, type ReportGroup, writeSupportAudit } from "@/server/support-admin";
import { SupportSummary } from "@/components/support-summary";
import { ResolveEnquiry } from "@/components/support-resolve";
import "@/components/support-form.css";

export const metadata = { title: "Vastu Nord · Support", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default async function SupportAdmin({searchParams}: {searchParams: Promise<{ after?: string; closed?: string }>}) {
  const request = new Request("https://vastunord-web.vercel.app/app/support-admin", { headers: await headers() });
  const ctx = await adminContext(request);
  if (ctx.response) {
    if (ctx.response.status === 503) throw Error("Support unavailable");
    notFound();
  }
  const en = (await savedLocale()) === "en";
  const t = (nb: string, english: string) => en ? english : nb;
  const { after, closed } = await searchParams;
  try {
    const { contacts, summary, failures, charges, grants, reports } = await ctx.db.$transaction(async tx => {
      await writeSupportAudit(tx, ctx.userId, ctx.workspaceId, "support.inbox.viewed", "operations");
      const [contacts, summary, failures, charges, grants] = await Promise.all([
        tx.supportRequest.findMany({ where: { resolvedAt: closed === "1" ? {not:null} : null }, orderBy: [{createdAt:"desc"},{id:"desc"}],
          take: 21, ...(isReceiptId(after) ? { cursor: { id:after }, skip:1 } : {}) }),
        operationsSummary(tx),
        tx.renderJob.findMany({where:{state:"FAILED"}, orderBy:{updatedAt:"desc"}, take:10, select:{id:true,toolId:true,updatedAt:true}}),
        tx.billingCharge.findMany({where:{state:{in:["FAILED","PENDING"]}}, orderBy:{periodStart:"desc"}, take:10, select:{id:true,state:true}}),
        tx.consentGrant.findMany({where:{state:"GRANTED"}, orderBy:{grantedAt:"desc"}, take:10, select:{id:true,channel:true,policyVersion:true}}),
      ]);
      const reports=await Promise.all((["newsletter","enquiries","prana","activity"] as const).map(async section=>({section,counts:await reportCounts(tx,section)})));
      return { contacts, summary, failures, charges, grants, reports };
    });
    const labels = [t("Åpne henvendelser","Open enquiries"),t("Ubekreftede e-postvarsler","Unconfirmed email notifications"),
      t("Mislykkede visualiseringer","Failed renders"),t("Aktive delingstillatelser","Active sharing permissions"),
      t("Ventende betalinger","Pending payments"),t("Mislykkede betalinger","Failed payments"),
      t("Uavklarte testforsøk","Uncertain test attempts"),t("Uavklarte kundeforsøk","Uncertain retail attempts")];
    const date = (value: Date) => new Intl.DateTimeFormat(en?"en-GB":"nb-NO",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Oslo"}).format(value);
    const sections:Record<ReportGroup,string>={operations:t("Drift","Operations"),newsletter:t("Nyhetsbrev","Newsletter"),enquiries:t("Henvendelser","Enquiries"),prana:t("Delte Prana-samtaler","Shared Prana conversations"),activity:t("Produktaktivitet","Product activity")};
    const names:Record<string,string>={pending:t("Venter på bekreftelse","Awaiting confirmation"),confirmed:t("Bekreftede abonnenter","Confirmed subscribers"),withdrawn:t("Avmeldt","Unsubscribed"),voluntarilyShared30d:t("Utdrag delt med support, 30 dager","Excerpts shared with support, 30 days"),renderJobs30d:t("Visualiseringsjobber, 30 dager","Render jobs, 30 days"),newAccounts30d:t("Nye kontoer, 30 dager","New accounts, 30 days"),support:t("Produkthjelp","Product support"),sales:t("Salg","Sales"),partnership:t("Samarbeid","Partnerships"),feedback:t("Tilbakemelding","Feedback"),watermark:t("Vannmerke","Watermark")};
    names.guestJobs30d=t("Gjestejobber, 30 dager","Guest jobs, 30 days");
    names.guestEmailDeliveries30d=t("Gjesteresultater sendt på e-post, 30 dager","Guest results sent by email, 30 days");
    return <main id="main" className="vn-support-admin"><Link href="/app/dashboard">{t("Oversikt","Overview")}</Link>
      <h1>{t("Support og drift", "Support and operations")}</h1>
      <nav className="vn-admin-index" aria-label={t("Rapporter","Reports")}>{reports.map(r=><a key={r.section} href={"#report-"+r.section}>{sections[r.section]}</a>)}</nav>
      <section className="vn-support-form"><h2>{t("Driftsoversikt","Operations summary")}</h2>
        <dl>{Object.values(summary).map((count,i)=><div key={labels[i]}><dt>{labels[i]}</dt><dd>{count}</dd></div>)}</dl>
        <a download="vastunord-operations.csv" href="/api/admin/support">{t("Last ned sammendrag som CSV","Download summary CSV")}</a><SupportSummary en={en}/></section>
      <div className="vn-admin-reports">{reports.map(({section,counts})=><section id={"report-"+section} key={section} className="vn-support-form"><h2>{sections[section]}</h2>
        {section==="enquiries" && <p>{t("Fordelt på tema de siste 30 dagene.","By topic over the past 30 days.")}</p>}
        {section==="prana" && <p>{t("Her vises bare det brukeren har valgt å sende inn med kontaktskjemaet.","Only excerpts a visitor chose to send through the contact form appear here.")}</p>}
        {Object.keys(counts).length ? <dl>{Object.entries(counts).map(([key,count])=><div key={key}><dt>{names[key]??key.replace(/^tool\./,"").replace(/-/g," ")}</dt><dd>{count}</dd></div>)}</dl>:
          <p>{section==="newsletter"?t("Nyhetsbrevet er ikke aktivert.","Newsletter signup is unavailable."):t("Ingen registrert aktivitet.","No recorded activity.")}</p>}
        {(section!=="newsletter" || process.env.NEWSLETTER_ENABLED==="true") && <div className="vn-admin-index">
          <a href={"/api/admin/support?section="+section} download>{t("Tall som CSV","Counts CSV")}</a>
          {section!=="activity" && <a href={"/api/admin/support?section="+section+"&format=records"} download>{t("Nyeste 250 oppføringer (CSV)","Latest 250 records (CSV)")}</a>}
        </div>}</section>)}</div>
      <section className="vn-support-form"><h2>{t("Henvendelser","Enquiries")}</h2>
        <nav><Link href="/app/support-admin">{t("Åpne","Open")}</Link> · <Link href="?closed=1">{t("Løste","Resolved")}</Link></nav>
        {!contacts.length && <p>{t("Ingen henvendelser i dette utvalget.","No enquiries in this view.")}</p>}
        {contacts.slice(0,20).map(item=><details key={item.id}><summary>{item.topic} · {date(item.createdAt)} · {item.name}</summary>
          <p>{item.email}{item.phone && " · " + item.phone}</p><p className="vn-support-text">{item.message}</p>
          <small>{item.notifiedAt ? t("E-postvarsel sendt","Email notification sent") : t("E-postvarsel ubekreftet","Email notification unconfirmed")}</small>
          {!item.resolvedAt && <ResolveEnquiry id={item.id} en={en}/>}</details>)}
        {contacts.length > 20 && <Link href={"?closed="+(closed==="1"?"1":"0")+"&after="+contacts[19].id}>{t("Neste side","Next page")}</Link>}</section>
      {[[t("Nylige mislykkede visualiseringer","Recent render failures"), failures.map(v=>v.toolId+" · "+v.id)],
        [t("Betalinger til oppfølging","Payments to review"),charges.map(v=>v.state+" · "+v.id)],
        [t("Delingstillatelser til gjennomgang","Sharing permissions for review"),grants.map(v=>v.channel+" · "+v.policyVersion+" · "+v.id)]
      ].map(([title,items])=><section key={String(title)} className="vn-support-form"><h2>{title}</h2>
        {Array.isArray(items) && items.length ? <ul>{items.map(v=><li key={v}>{v}</li>)}</ul>:<p>{t("Ingen oppføringer","No records")}</p>}</section>)}
    </main>;
  } finally { await ctx.db.$disconnect(); }
}
