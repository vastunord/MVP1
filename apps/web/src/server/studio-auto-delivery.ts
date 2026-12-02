import { isIP } from "node:net";
import type { PrismaClient } from "@/generated/prisma/client";
import { guestIdentity } from "./guest-studio.ts";
import { sendTransactionalEmail } from "./resend-delivery.ts";
import { reserveSessionResults } from "./session-results.ts";
import { batchStatus, type Batch } from "./studio-batches.ts";

export const renderContactPrefix = "vn:studio-mail:render-contact:";

export function renderContact(email: string, language: string, request: Request) {
  const address=request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const network=isIP(address)===4 ? address.split(".").slice(0,3).join(".")+".0/24"
    : isIP(address)===6 ? new URL("http://["+address+"]/").hostname.slice(1,-1).split(":").slice(0,3).join(":")+"…"
    : "";
  const agent=request.headers.get("user-agent") || "";
  const device=/iPad|Tablet/i.test(agent) ? "Tablet" : /Mobile|Android/i.test(agent) ? "Mobile" : agent ? "Desktop" : "";
  const browser=/Edg(e|A|iOS)?\//.test(agent) ? "Edge" : /Chrom(e|ium)\/|CriOS\//.test(agent) ? "Chrome" :
    /Firefox\/|FxiOS\//.test(agent) ? "Firefox" : /Safari\//.test(agent) ? "Safari" : "";
  return {email,language,network,device,browser};
}

export async function sendReadyGuestBatch(db:PrismaClient, batch:Batch, workspaceId:string, jobs:Awaited<ReturnType<typeof batchStatus>>, secret:string, send=sendTransactionalEmail) {
  if (jobs.some(job=>job.state==="RUNNING" || job.state==="QUEUED" || job.state==="UNCERTAIN")) return "pending";
  const ready=jobs.find(job=>job.asset);
  if (!ready) return "empty";
  const contact=await db.verification.findFirst({where:{id:renderContactPrefix+batch.children[0],expiresAt:{gt:new Date()}}});
  if (!contact) return "unavailable";
  const {email,language}=JSON.parse(contact.value) as {email:string;language:string};
  if (guestIdentity("email",email,secret)!==batch.manifest.principal) return "unavailable";
  if (await db.guestStudioAttempt.count({where:{jobId:{in:batch.children},deliveredAt:{not:null}}})) return "sent";
  const scope={workspaceId,userId:null,sessionHash:batch.manifest.session};
  const reservation=await db.$transaction(tx=>reserveSessionResults(tx,scope,ready.id,email,false,secret,language));
  if (!reservation.sent) {
    const en=language==="en";
    await send(email,en?"Your VastuNord images":"Dine VastuNord-bilder",
      (en?"Open your private gallery to view and download your full-resolution images. Each image is available for 30 days."
        :"Åpne det private galleriet for å se og laste ned bildene i full oppløsning. Hvert bilde er tilgjengelig i 30 dager.")+
      "\n\nhttps://vastunord-web.vercel.app/guest-result#"+reservation.token,reservation.key);
  }
  await db.$transaction(async tx=>{
    await tx.auditEvent.createMany({data:[{id:reservation.key+"-sent",action:"studio.session.delivery.sent",targetType:"renderJob",targetId:ready.id,workspaceId}],skipDuplicates:true});
    await tx.$executeRaw`UPDATE "GuestStudioAttempt" SET "deliveredAt"=coalesce("deliveredAt",now()) WHERE "jobId"=${ready.id} AND "sessionHash"=${scope.sessionHash}`;
  });
  return "sent";
}

export async function deliverCompletedGuestBatches(db:PrismaClient, secret:string) {
  const pending=await db.$queryRaw<{workspaceId:string;metadata:Batch}[]>`
    SELECT a."workspaceId",a.metadata FROM "AuditEvent" a
    JOIN "Verification" v ON v.id=${renderContactPrefix}||(a.metadata->'children'->>0) AND v."expiresAt">now()
    WHERE a.action='studio.render.batch.admitted'
      AND EXISTS(SELECT FROM "RenderJob" j WHERE j."workspaceId"=a."workspaceId" AND a.metadata->'children' ? j.id AND j.state='SUCCEEDED')
      AND NOT EXISTS(SELECT FROM "RenderJob" j LEFT JOIN "RetailSupplierAttempt" r ON r."jobId"=j.id
        WHERE j."workspaceId"=a."workspaceId" AND a.metadata->'children' ? j.id AND (j.state IN ('QUEUED','RUNNING') OR r.state='UNCERTAIN'))
      AND NOT EXISTS(SELECT FROM "GuestStudioAttempt" g WHERE a.metadata->'children' ? g."jobId" AND g."deliveredAt" IS NOT NULL)
    ORDER BY a."occurredAt" LIMIT 3`;
  const sent=await Promise.all(pending.map(async row=>
    sendReadyGuestBatch(db,row.metadata,row.workspaceId,await batchStatus(db,row.metadata),secret).catch(()=>"unavailable")));
  return sent.filter(result=>result==="sent").length;
}
