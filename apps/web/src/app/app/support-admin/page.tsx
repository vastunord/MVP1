import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import { savedLocale } from "@/lib/locale-server";
import { isReceiptId } from "@/lib/support";
import { adminContext, operationsSummary, writeSupportAudit } from "@/server/support-admin";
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
    const { contacts, summary, failures, charges, grants } = await ctx.db.$transaction(async tx => {
      await writeSupportAudit(tx, ctx.userId, ctx.workspaceId, "support.inbox.viewed", "operations");
      const [contacts, summary, failures, charges, grants] = await Promise.all([
        tx.supportRequest.findMany({ where: { resolvedAt: closed === "1" ? {not:null} : null }, orderBy: [{createdAt:"desc"},{id:"desc"}],
          take: 21, ...(isReceiptId(after) ? { cursor: { id:after }, skip:1 } : {}) }),
        operationsSummary(tx),
        tx.renderJob.findMany({where:{state:"FAILED"}, orderBy:{updatedAt:"desc"}, take:10, select:{id:true,toolId:true,updatedAt:true}}),
        tx.billingCharge.findMany({where:{state:{in:["FAILED","PENDING"]}}, orderBy:{periodStart:"desc"}, take:10, select:{id:true,state:true}}),
        tx.consentGrant.findMany({where:{state:"GRANTED"}, orderBy:{grantedAt:"desc"}, take:10, select:{id:true,channel:true,policyVersion:true}}),
      ]);
      return { contacts, summary, failures, charges, grants };
    });
    const labels = [t("Åpne henvendelser","Open enquiries"),t("Ubekreftede e-postvarsler","Unconfirmed email notifications"),
      t("Mislykkede visualiseringer","Failed renders"),t("Aktive delingstillatelser","Active sharing permissions"),
      t("Ventende betalinger","Pending payments"),t("Mislykkede betalinger","Failed payments"),
      t("Uavklarte testforsøk","Uncertain test attempts"),t("Uavklarte kundeforsøk","Uncertain retail attempts")];
    const date = (value: Date) => new Intl.DateTimeFormat(en?"en-GB":"nb-NO",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Oslo"}).format(value);
    return <main id="main" className="vn-support-admin"><Link href="/app/dashboard">{t("Oversikt","Overview")}</Link>
      <h1>{t("Support og drift", "Support and operations")}</h1>
      <section className="vn-support-form"><h2>{t("Driftsoversikt","Operations summary")}</h2>
        <dl>{Object.values(summary).map((count,i)=><div key={labels[i]}><dt>{labels[i]}</dt><dd>{count}</dd></div>)}</dl>
        <a download="vastunord-operations.csv" href="/api/admin/support">{t("Last ned sammendrag som CSV","Download summary CSV")}</a></section>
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
