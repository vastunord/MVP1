import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { renderIncreasePolicy } from "../lib/support.ts";
import { customerReference, guestIdentity, guestRenderAllowance, renderIncreaseGranted } from "./guest-studio.ts";
import { sendTransactionalEmail } from "./resend-delivery.ts";
import { initialFreeRenderLimit } from "../lib/render-entitlement.ts";

export async function requestRenderIncrease(tx: Prisma.TransactionClient, email: string, principal: string, locale: string) {
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"guest-email:"+principal},0))`;
  const pending=await tx.supportRequest.findFirst({
    where:{email,policyVersion:renderIncreasePolicy,resolvedAt:null},orderBy:{createdAt:"desc"},
    select:{id:true,notifiedAt:true},
  });
  if (pending) return pending;
  if ((await guestRenderAllowance(tx,principal)).remaining>0) return null;
  const recent=await tx.supportRequest.findFirst({
    where:{email,policyVersion:renderIncreasePolicy,createdAt:{gt:new Date(Date.now()-86400_000)}},
    select:{id:true,notifiedAt:true},
  });
  return recent ?? tx.supportRequest.create({data:{
    name:locale==="en"?"Additional renders":"Flere genereringer",email,locale,topic:"support",
    message:locale==="en"?"Verified customer requested additional free renders.":"Bekreftet kunde ba om flere gratis genereringer.",
    policyVersion:renderIncreasePolicy, id:randomUUID(),
  },select:{id:true,notifiedAt:true}});
}

export async function approveRenderIncrease(tx: Prisma.TransactionClient, ticketId: string, operator: {userId:string;workspaceId:string}, secret:string) {
  const ticket=await tx.supportRequest.findFirst({where:{id:ticketId,policyVersion:renderIncreasePolicy},select:{email:true}});
  if (!ticket) return false;
  const mailboxHash=guestIdentity("email",ticket.email,secret);
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"guest-email:"+mailboxHash},0))`;
  const accepted=await tx.supportRequest.updateMany({where:{id:ticketId,resolvedAt:null},data:{resolvedAt:new Date(),resolvedBy:operator.userId}});
  if (!accepted.count) return Boolean(await tx.auditEvent.findUnique({where:{id:"studio-allowance:"+ticketId},select:{id:true}}));
  await tx.auditEvent.create({data:{id:"studio-allowance:"+ticketId,actorId:operator.userId,workspaceId:operator.workspaceId,
    action:renderIncreaseGranted,targetType:"support",targetId:ticketId,metadata:{mailboxHash,outputs:initialFreeRenderLimit}}});
  return true;
}

export async function notifyRenderIncrease(db: Pick<Prisma.TransactionClient,"supportRequest">, ticket: {id:string;email:string}, secret:string) {
  const id=customerReference(guestIdentity("email",ticket.email,secret));
  await sendTransactionalEmail("contact@vastu.no","VastuNord · More renders requested",
    [id,ticket.email,"Request "+ticket.id,"https://vastunord-web.vercel.app/admin/contacts?tab=allowance"].join("\n"),
    "studio-allowance-"+ticket.id);
  await db.supportRequest.updateMany({where:{id:ticket.id,notifiedAt:null},data:{notifiedAt:new Date()}});
}

export async function retryRenderIncreaseNotifications(db: Pick<Prisma.TransactionClient,"supportRequest">, secret:string) {
  const pending=await db.supportRequest.findMany({where:{policyVersion:renderIncreasePolicy,notifiedAt:null,
    resolvedAt:null,createdAt:{gt:new Date(Date.now()-23*3600_000)}},
    select:{id:true,email:true},orderBy:{createdAt:"asc"},take:4});
  await Promise.allSettled(pending.map(ticket=>notifyRenderIncrease(db,ticket,secret)));
}
