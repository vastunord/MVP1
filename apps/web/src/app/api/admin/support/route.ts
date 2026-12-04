import { displaySupportMessage, isReceiptId, pranaSupportPrefix, csvCell } from "@/lib/support";
import { adminContext, reportCounts, reportGroups, type ReportGroup, writeSupportAudit } from "@/server/support-admin";
import { approveRenderIncrease } from "@/server/studio-increase";
import { requestBody } from "@/server/request-auth";
import { intakeReply } from "@/server/intake";

export async function GET(request: Request) {
  const ctx = await adminContext(request);
  if (ctx.response) return ctx.response;
  try {
    const query=new URL(request.url).searchParams;
    const section = query.get("section") || "operations";
    if (!reportGroups.includes(section as ReportGroup)) return intakeReply("invalid",400);
    const records=query.get("format")==="records";
    if (records && !["newsletter","enquiries","prana"].includes(section)) return intakeReply("invalid",400);
    if (section==="newsletter" && process.env.NEWSLETTER_ENABLED!=="true") return intakeReply("unavailable",503);
    const csv = await ctx.db.$transaction(async tx => {
      await writeSupportAudit(tx, ctx.userId, ctx.workspaceId, "support.summary.exported", section);
      if (records && section==="newsletter") {
        const rows=await tx.newsletterSubscriber.findMany({where:{confirmedAt:{not:null},unsubscribedAt:null},select:{email:true,locale:true,confirmedAt:true},
          orderBy:[{confirmedAt:"desc"},{id:"desc"}],take:250});
        return ["email,language,confirmed_utc",...rows.map(row=>[row.email,row.locale,row.confirmedAt!.toISOString()].map(csvCell).join(","))].join("\r\n");
      }
      if (records) {
        const rows=await tx.supportRequest.findMany({where:section==="prana"?{message:{startsWith:pranaSupportPrefix}}:{},
          select:{id:true,topic:true,email:true,locale:true,createdAt:true,message:true},orderBy:[{createdAt:"desc"},{id:"desc"}],take:250});
        return ["reference,topic,email,language,created_utc,message",...rows.map(row=>[row.id,row.topic,row.email,row.locale,row.createdAt.toISOString(),displaySupportMessage(row.message)].map(csvCell).join(","))].join("\r\n");
      }
      const summary=await reportCounts(tx,section as ReportGroup);
      return ["metric,count", ...Object.entries(summary).filter(([key])=>/^[a-z][\w.-]{0,100}$/i.test(key)).map(([key,value]) => key + "," + value)].join("\r\n");
    });
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="vastunord-'+section+'.csv"', "Cache-Control": "private, no-store" } });
  } catch { return intakeReply("unavailable", 503); }
  finally { await ctx.db.$disconnect(); }
}

export async function PATCH(request: Request) {
  const ctx = await adminContext(request, true);
  if (ctx.response) return ctx.response;
  try {
    let id, action;
    try { ({id,action}=await requestBody(request)); } catch { return intakeReply("invalid", 400); }
    if (!isReceiptId(id)) return intakeReply("invalid", 400);
    const ticketId = id;
    const found = await ctx.db.$transaction(async tx => {
      if (action==="approve-renders") return Number(await approveRenderIncrease(tx,ticketId,ctx,process.env.BETTER_AUTH_SECRET ?? ""));
      const result = await tx.supportRequest.updateMany({ where: { id: ticketId, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedBy: ctx.userId } });
      if (result.count) await writeSupportAudit(tx, ctx.userId, ctx.workspaceId, "support.enquiry.resolved", ticketId);
      return result.count || await tx.supportRequest.count({ where: { id: ticketId, resolvedAt: { not: null } } });
    });
    return found ? intakeReply("resolved", 200) : intakeReply("unavailable", 404);
  } catch { return intakeReply("unavailable", 503); }
  finally { await ctx.db.$disconnect(); }
}
