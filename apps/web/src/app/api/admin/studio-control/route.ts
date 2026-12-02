import { adminContext } from "@/server/support-admin";
import { requestBody } from "@/server/request-auth";
import { guestDispatchControl, guestDispatchPaused } from "@/server/studio-batches";
import { recordGuestRights } from "@/server/studio-guest-rights";
import { jobIdPattern, RenderError } from "@/server/mnml";
import { lockStudioExposure } from "@/server/studio-daily-cost";

const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request) {
  const context=await adminContext(request,true);
  if ("response" in context) return context.response;
  try {
    const input=await requestBody(request);
    const {paused,asset,caseId}=input;
    if (input.action==="restrict" && typeof asset==="string" && jobIdPattern.test(asset) &&
        typeof caseId==="string" && jobIdPattern.test(caseId)) {
      await context.db.$transaction(tx=>recordGuestRights(tx,{assetId:asset,caseId,operator:context.userId,decision:"restrict"}));
      return reply({recorded:true});
    }
    if (typeof paused!=="boolean") return reply({error:"Invalid control"},400);
    await context.db.$transaction(async tx=>{
      await lockStudioExposure(tx);
      if (await guestDispatchPaused(tx)===paused) return;
      await tx.auditEvent.create({data:{workspaceId:context.workspaceId,actorId:context.userId,
        action:guestDispatchControl,targetType:"studio",targetId:"global",metadata:{paused}}});
    });
    return reply({paused});
  } catch (error) {
    if (error instanceof RenderError) return reply({error:error.message},error.status);
    return reply({error:"Control unavailable"},503);
  }
  finally {await context.db.$disconnect();}
}
