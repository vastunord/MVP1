import { adminContext } from "@/server/support-admin";
import { requestBody } from "@/server/request-auth";
import { guestDispatchControl, guestDispatchPaused } from "@/server/studio-batches";
import { lockStudioExposure } from "@/server/studio-daily-cost";

const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request) {
  const context=await adminContext(request,true);
  if ("response" in context) return context.response;
  try {
    const {paused}=await requestBody(request).catch(()=>({paused:null}));
    if (typeof paused!=="boolean") return reply({error:"Invalid control"},400);
    await context.db.$transaction(async tx=>{
      await lockStudioExposure(tx);
      if (await guestDispatchPaused(tx)===paused) return;
      await tx.auditEvent.create({data:{workspaceId:context.workspaceId,actorId:context.userId,
        action:guestDispatchControl,targetType:"studio",targetId:"global",metadata:{paused}}});
    });
    return reply({paused});
  } catch {return reply({error:"Control unavailable"},503);}
  finally {await context.db.$disconnect();}
}
