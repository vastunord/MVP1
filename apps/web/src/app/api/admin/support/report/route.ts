import {adminContext,writeSupportAudit} from "@/server/support-admin";
import {readReport} from "@/server/report-explorer";
import {parseReportFilter} from "@/lib/report-explorer";
import {requestBody} from "@/server/request-auth";
import {csvCell} from "@/lib/support";
import {intakeReply} from "@/server/intake";

export async function POST(request:Request){
  const ctx=await adminContext(request,true);
  if(ctx.response)return ctx.response;
  try{
    let body;try{body=await requestBody(request);}catch{return intakeReply("invalid",400);}
    const filter=parseReportFilter(body), exporting=body.format==="csv";
    if(!filter || (body.format!==undefined && !exporting))return intakeReply("invalid",400);
    const report=await ctx.db.$transaction(async tx=>{
      await writeSupportAudit(tx,ctx.userId,ctx.workspaceId,exporting?"report.records.exported":"report.records.viewed",filter.tab);
      return readReport(tx,filter,exporting);
    });
    const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"};
    if(!exporting)return Response.json(report,{headers});
    const rows=report.rows.map(r=>[r.id,r.name,r.email,r.status,r.locale,r.at,r.detail].map(csvCell).join(","));
    return new Response(["reference,name,email,status,language,date,detail",...rows].join("\r\n"),{headers:{...headers,
      "Content-Disposition":'attachment; filename="vastunord-'+filter.tab+'.csv"',"Content-Type":"text/csv; charset=utf-8"}});
  } catch{return intakeReply("unavailable",503);} finally{await ctx.db.$disconnect();}
}
