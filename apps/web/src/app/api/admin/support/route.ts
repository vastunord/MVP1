import { isReceiptId } from "@/lib/support";
import { adminContext, operationsSummary, writeSupportAudit } from "@/server/support-admin";
import { requestBody } from "@/server/request-auth";
import { intakeReply } from "@/server/intake";

export async function GET(request: Request) {
  const ctx = await adminContext(request);
  if (ctx.response) return ctx.response;
  try {
    const summary = await ctx.db.$transaction(async tx => {
      await writeSupportAudit(tx, ctx.userId, ctx.workspaceId, "support.summary.exported", "operations");
      return operationsSummary(tx);
    });
    const csv = ["metric,count", ...Object.entries(summary).map(([key,value]) => key + "," + value)].join("\r\n");
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="vastunord-operations.csv"', "Cache-Control": "private, no-store" } });
  } catch { return intakeReply("unavailable", 503); }
  finally { await ctx.db.$disconnect(); }
}

export async function PATCH(request: Request) {
  const ctx = await adminContext(request, true);
  if (ctx.response) return ctx.response;
  try {
    let id;
    try { id = (await requestBody(request)).id; } catch { return intakeReply("invalid", 400); }
    if (!isReceiptId(id)) return intakeReply("invalid", 400);
    const ticketId = id;
    const found = await ctx.db.$transaction(async tx => {
      const result = await tx.supportRequest.updateMany({ where: { id: ticketId, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedBy: ctx.userId } });
      if (result.count) await writeSupportAudit(tx, ctx.userId, ctx.workspaceId, "support.enquiry.resolved", ticketId);
      return result.count || await tx.supportRequest.count({ where: { id: ticketId, resolvedAt: { not: null } } });
    });
    return found ? intakeReply("resolved", 200) : intakeReply("unavailable", 404);
  } catch { return intakeReply("unavailable", 503); }
  finally { await ctx.db.$disconnect(); }
}
