import {adminContext} from "@/server/support-admin";
import {intakeReply} from "@/server/intake";
import {readReportDashboard} from "@/server/report-dashboard";

export async function GET(request:Request) {
  const ctx=await adminContext(request);
  if (ctx.response) return ctx.response;
  try {
    const cursor=new URL(request.url).searchParams.get("since");
    const since=cursor ? new Date(cursor) : undefined;
    if (since && (!Number.isFinite(+since) || since.toISOString()!==cursor))
      return intakeReply("invalid",400);
    const dashboard=await readReportDashboard(ctx.db,since);
    return Response.json(dashboard,{headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
  } catch {return intakeReply("unavailable",503);}
  finally {await ctx.db.$disconnect();}
}
