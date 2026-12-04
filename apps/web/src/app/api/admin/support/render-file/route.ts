import { adminContext } from "@/server/support-admin";
import { readMarkedFile } from "@/server/studio-auto-delivery";
import { isProductionDatabase, productionStore } from "@/server/production-target";
import { requestBody } from "@/server/request-auth";
import { watermarkedResult } from "@/server/session-results";

const headers={
  "Cache-Control":"private, no-store","Referrer-Policy":"no-referrer",
  "X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow",
};
const unavailable=(status:number)=>new Response(null,{status,headers});

export async function POST(request: Request) {
  if (process.env.VERCEL_ENV!=="production" || process.env.APP_ENV!=="production" ||
      !isProductionDatabase(process.env.DATABASE_URL) || process.env.BLOB_STORE_ID!==productionStore) return unavailable(503);
  const ctx=await adminContext(request,true);
  if (ctx.response) return ctx.response;
  try {
    const input=await requestBody(request).catch(()=>null);
    if (typeof input?.jobId!=="string" || !/^[-\w]{1,100}$/.test(input.jobId)) return unavailable(400);
    const jobId=input.jobId;
    const rendered=await ctx.db.$transaction(async tx=>{
      const job=await tx.renderJob.findUnique({where:{id:jobId},select:{workspaceId:true,workspace:{select:{personalOwnerId:true}}}});
      if (!job) return null;
      const marked=await watermarkedResult(tx,{workspaceId:job.workspaceId,userId:job.workspace.personalOwnerId},jobId);
      if (!marked?.sha256) return null;
      await tx.auditEvent.create({data:{workspaceId:job.workspaceId,actorId:ctx.userId,targetType:"renderJob",
        targetId:jobId,action:"studio.marked.download.authorized"}});
      return marked;
    });
    if (!rendered?.sha256) return unavailable(404);
    const bytes=await readMarkedFile({key:rendered.key,sha256:rendered.sha256,byteSize:Number(rendered.byteSize)});
    return new Response(Buffer.from(bytes),{headers:{...headers,"Content-Type":"image/webp",
      "Content-Disposition":'attachment; filename="VastuNord-'+jobId+'-watermarked.webp"'}});
  } catch { return unavailable(503); }
  finally { await ctx.db.$disconnect(); }
}
