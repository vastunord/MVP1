import { adminContext, reportCounts, writeSupportAudit } from "@/server/support-admin";
import { intakeReply } from "@/server/intake";
import { requestBody } from "@/server/request-auth";
import { GroqLimitReached, adminSummarySettings, summarizeOperations } from "@/server/prana";
import { reserveConsultation } from "@/server/prana-quota";
import { visitorQuotaStore } from "@/server/prana-quota-blob";

export async function POST(request: Request) {
  const ctx=await adminContext(request,true);
  if(ctx.response) return ctx.response;
  try {
    let language;
    try { language=(await requestBody(request)).language; } catch { return intakeReply("invalid",400); }
    if(language!=="en" && language!=="nb-NO") return intakeReply("invalid",400);
    const settings=adminSummarySettings(process.env);
    if(!settings) return intakeReply("unavailable",503);
    const metrics=await ctx.db.$transaction(async tx=>{
      await writeSupportAudit(tx,ctx.userId,ctx.workspaceId,"support.summary.requested","operations");
      return Object.assign({},...await Promise.all((["operations","newsletter","prana","activity"] as const).map(s=>reportCounts(tx,s))));
    });
    const visitor=request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "shared";
    if(!await reserveConsultation(visitorQuotaStore(),visitor,process.env.BETTER_AUTH_SECRET ?? "",Date.now(),ctx.userId))
      return intakeReply("limited",429);
    const summary=await summarizeOperations(settings.azure,language,metrics,request.signal);
    return Response.json({summary},{headers:{"Cache-Control":"private, no-store"}});
  } catch(error) { return error instanceof GroqLimitReached ? intakeReply("limited",429) : intakeReply("unavailable",503); }
  finally { await ctx.db.$disconnect(); }
}
