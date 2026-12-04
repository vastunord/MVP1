import { createHash, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { get } from "@vercel/blob";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { guestIdentity, validDeliveryEmail } from "./guest-studio.ts";
import { verifiedExportBytes } from "./export-bytes.ts";
import { productionStore } from "./production-target.ts";
import { ResendDeliveryError, sendStudioResultEmail, studioMailStatus, type ResendStatus } from "./resend-delivery.ts";
import { readSessionResult, reserveSessionResults, watermarkedResult } from "./session-results.ts";
import { batchStatus, type Batch } from "./studio-batches.ts";
import { prepareStudioResultEmail, studioEmailLanguage, type ResultEmailVersion } from "./studio-result-email.ts";
import { managementPrefix, reserveResultManagement } from "./studio-result-management.ts";
import { renderBriefPrefix } from "./studio-render-consent.ts";

export const renderContactPrefix = "vn:studio-mail:render-contact:";
export const resultDeliveryPrefix = "vn:studio-mail:delivery:";
const retryDelay = [60_000, 5*60_000, 15*60_000];
const maxAttempts = retryDelay.length + 1;
// Resend guarantees the same idempotency key for 24h. Never retry an ambiguous
// send close to or outside its window, even after a prolonged worker outage.
const retryWindow = 12 * 60 * 60_000;
const attemptLease = 2 * 60_000;
const nextStatusCheck = 15 * 60_000;
type DeliveryError = "export-unavailable" | "content-changed" | "retry-window-elapsed" | ResendDeliveryError["reason"];
type DeliveryRecord = {
  deliveryId:string;attemptCount:number;firstAttemptAt:string;lastAttemptAt:string;outputIds:string[];
  status:"sending"|"retry"|"failed"|"accepted";nextRetryAt?:string;error?:DeliveryError;
  fingerprint?:string;acceptedAt?:string;providerMessageId?:string;providerStatus?:ResendStatus;
  providerCheckedAt?:string;
  templateVersion?:ResultEmailVersion;
};
type Jobs = Awaited<ReturnType<typeof batchStatus>>;
type MarkedFile = {key:string;sha256:string|null;byteSize:number};

const later = (delay:number) => new Date(Date.now()+delay).toISOString();
const due = (state:DeliveryRecord) => !state.nextRetryAt || Date.parse(state.nextRetryAt)<=Date.now();
const mostRecentExpiry = (jobs:Jobs) => new Date(Math.max(...jobs.map(job=>job.expiresAt ? +job.expiresAt : 0)));

async function readMarkedFile(file:MarkedFile) {
  if (!file.sha256) throw new Error("Export hash unavailable");
  const blob = await get(file.key,{access:"private",storeId:productionStore,useCache:false,abortSignal:AbortSignal.timeout(6_000)});
  if (!blob || blob.statusCode!==200) throw new Error("Export unavailable");
  if (blob.blob.pathname!==file.key || blob.blob.contentType!=="image/webp" || blob.blob.size!==file.byteSize) {
    await blob.stream.cancel();
    throw new Error("Export metadata mismatch");
  }
  return verifiedExportBytes(blob.stream,file.byteSize,file.sha256);
}

const deliveryIO = {send:sendStudioResultEmail,readMarked:readMarkedFile};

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

async function deliveryState(tx:Pick<PrismaClient,"verification">,id:string) {
  const row = await tx.verification.findUnique({where:{id},select:{value:true}});
  return row ? JSON.parse(row.value) as DeliveryRecord : null;
}

async function updateAttempt(db:PrismaClient,id:string,attemptCount:number,change:(state:DeliveryRecord,tx:Prisma.TransactionClient)=>Promise<DeliveryRecord>) {
  return db.$transaction(async tx=>{
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${id},0))`;
    const state = await deliveryState(tx,id);
    if (state?.status!=="sending" || state.attemptCount!==attemptCount) return false;
    const updated = await change(state,tx);
    await tx.verification.update({where:{id},data:{value:JSON.stringify(updated)}});
    return true;
  });
}

async function recordDeliveryFailure(db:PrismaClient,id:string,attemptCount:number,error:DeliveryError,retryable:boolean) {
  const retry = retryable && attemptCount<maxAttempts;
  await updateAttempt(db,id,attemptCount,async state=>({
    ...state,status:retry ? "retry" : "failed",error,nextRetryAt:retry ? later(retryDelay[attemptCount-1]) : undefined,
  }));
  return retry ? "retry" : "failed";
}

export async function sendReadyGuestBatch(db:PrismaClient,batch:Batch,workspaceId:string,jobs:Jobs,secret:string,io=deliveryIO) {
  if (jobs.some(job=>job.state==="RUNNING" || job.state==="QUEUED" || job.state==="UNCERTAIN")) return "pending";
  const ready = jobs.filter(job=>job.asset && job.expiresAt && +job.expiresAt>Date.now());
  if (!ready.length) return "empty";
  const anchor = batch.children[0];
  const contact=await db.verification.findFirst({where:{id:renderContactPrefix+anchor,expiresAt:{gt:new Date()}}});
  if (!contact) return "unavailable";
  const {email,language}=JSON.parse(contact.value) as {email:string;language:string};
  if (!validDeliveryEmail(email) || guestIdentity("email",email,secret)!==batch.manifest.principal) return "unavailable";
  const scope={workspaceId,userId:null,sessionHash:batch.manifest.session,principal:batch.manifest.principal};
  const id = resultDeliveryPrefix+anchor;
  const attempt = await db.$transaction(async tx=>{
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${id},0))`;
    const prior = await deliveryState(tx,id);
    if (prior?.status==="accepted" || await tx.guestStudioAttempt.count({where:{jobId:{in:batch.children},sessionHash:scope.sessionHash,deliveredAt:{not:null}}}))
      return {status:"sent"} as const;
    if (prior && (prior.status==="failed" || !due(prior))) return {status:prior.status==="failed" ? "failed" : "retry"} as const;
    if (prior && (prior.attemptCount>=maxAttempts || Date.now()-Date.parse(prior.firstAttemptAt)>=retryWindow)) {
      await tx.verification.update({where:{id},data:{value:JSON.stringify({...prior,status:"failed",error:"retry-window-elapsed",nextRetryAt:undefined})}});
      return {status:"failed"} as const;
    }
    const reservation = await reserveSessionResults(tx,scope,ready[0].id,email,false,secret,studioEmailLanguage(language));
    if (reservation.sent) return {status:"sent"} as const;
    const now = new Date().toISOString();
    const state:DeliveryRecord = {
      ...prior,deliveryId:prior?.deliveryId ?? randomUUID(),attemptCount:(prior?.attemptCount ?? 0)+1,
      firstAttemptAt:prior?.firstAttemptAt ?? now,lastAttemptAt:now,
      outputIds:prior?.outputIds ?? ready.map(job=>job.id),status:"sending",nextRetryAt:later(attemptLease),
      templateVersion:prior ? (prior.templateVersion ?? 1) : 2,
    };
    const value = JSON.stringify(state);
    await tx.verification.upsert({where:{id},create:{id,identifier:id,value,expiresAt:mostRecentExpiry(ready)},update:{value}});
    return {reservation,state};
  });
  if ("status" in attempt) return attempt.status;

  const {reservation,state} = attempt;
  const failure = (error:DeliveryError,retryable:boolean) => recordDeliveryFailure(db,id,state.attemptCount,error,retryable);
  if (ready.length!==state.outputIds.length || ready.some(job=>!state.outputIds.includes(job.id))) return failure("content-changed",false);
  let mail:Awaited<ReturnType<typeof prepareStudioResultEmail>>;
  try {
    const gallery = await readSessionResult(db,reservation.token);
    const outputs = await Promise.all(ready.map(async job=>({job,marked:await watermarkedResult(db,scope,job.id)})));
    if (!gallery.items || gallery.items.length!==outputs.length) return failure("export-unavailable",true);
    async function* authorizedParts() {
      for (const item of gallery.items!) {
        const marked = await readSessionResult(db,reservation.token,item.index);
        if (!("key" in marked) || !marked.sha256) throw new Error("Marked result unavailable");
        const output = outputs.find(output=>output.marked?.key===marked.key && output.marked.sha256===marked.sha256);
        if (!output) throw new Error("Marked result mismatch");
        const grant = await db.$transaction(tx=>reserveResultManagement(tx,scope,output.job.id,secret));
        yield {renderId:output.job.id,index:item.index,expiresAt:grant.expiresAt,managementToken:grant.token,
          marked:await io.readMarked(marked)};
      }
    }
    mail=await prepareStudioResultEmail(reservation.language,reservation.token,authorizedParts(),state.templateVersion);
    const current = await readSessionResult(db,reservation.token);
    if (!current.items || current.items.length!==outputs.length) return failure("content-changed",false);
  } catch { return failure("export-unavailable",true); }

  const fingerprint = createHash("sha256").update(JSON.stringify(mail)).digest("hex");
  if (state.fingerprint && state.fingerprint!==fingerprint) return failure("content-changed",false);
  if (!await updateAttempt(db,id,state.attemptCount,async prior=>({...prior,fingerprint}))) return "retry";
  let accepted:Awaited<ReturnType<typeof sendStudioResultEmail>>;
  try { accepted=await io.send(email,mail,reservation.key); }
  catch (error) {
    return error instanceof ResendDeliveryError ? failure(error.reason,error.retryable) : failure("transport-unavailable",true);
  }
  const finished = await updateAttempt(db,id,state.attemptCount,async (prior,tx)=>{
    await tx.auditEvent.createMany({data:[{id:reservation.key+"-sent",action:"studio.session.delivery.sent",targetType:"renderJob",targetId:anchor,workspaceId,
      metadata:{deliveryId:state.deliveryId,outputIds:state.outputIds}}],skipDuplicates:true});
    await tx.$executeRaw`UPDATE "GuestStudioAttempt" SET "deliveredAt"=coalesce("deliveredAt",now())
      WHERE "jobId" IN (SELECT jsonb_array_elements_text(${JSON.stringify(state.outputIds)}::jsonb)) AND "sessionHash"=${scope.sessionHash}`;
    return {...prior,status:"accepted",acceptedAt:new Date().toISOString(),providerMessageId:accepted.id,error:undefined,nextRetryAt:undefined};
  });
  return finished ? "sent" : "retry";
}

// An older ready batch may predate recipient capture. Its existing verified owner
// may request this same delivery, within the original image retention period.
export async function sendExistingGuestBatch(db:PrismaClient,scope:{workspaceId:string;sessionHash:string},jobId:string,email:string,language:string,secret:string) {
  const principal = guestIdentity("email",email,secret);
  const [row] = await db.$queryRaw<{metadata:Batch}[]>`
    SELECT a.metadata FROM "AuditEvent" a JOIN "RenderJob" j ON j.id=${jobId} AND j."workspaceId"=a."workspaceId"
    JOIN "GuestStudioAttempt" g ON g."jobId"=j.id AND g."sessionHash"=${scope.sessionHash} AND g."emailHash"=${principal}
    WHERE a."workspaceId"=${scope.workspaceId} AND a.action='studio.render.batch.admitted'
      AND a.metadata->>'digest'=j."submissionSettings"->>'manifestDigest' AND a.metadata->'children' ? j.id`;
  if (!row) return "unavailable";
  const jobs = await batchStatus(db,row.metadata);
  const expiresAt = mostRecentExpiry(jobs.filter(job=>job.asset));
  if (Number.isFinite(+expiresAt) && +expiresAt>Date.now()) {
    const id = renderContactPrefix+row.metadata.children[0];
    await db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${id},0))`;
      await tx.verification.deleteMany({where:{id,expiresAt:{lte:new Date()}}});
      await tx.verification.createMany({skipDuplicates:true,data:[{id,identifier:id,expiresAt,
        value:JSON.stringify({email,language:studioEmailLanguage(language)})}]});
    });
  }
  return sendReadyGuestBatch(db,row.metadata,scope.workspaceId,jobs,secret);
}

export async function deliverCompletedGuestBatches(db:PrismaClient, secret:string) {
  const pending=await db.$queryRaw<{workspaceId:string;metadata:Batch}[]>`
    SELECT a."workspaceId",a.metadata FROM "AuditEvent" a
    JOIN "Verification" v ON v.id=${renderContactPrefix}||(a.metadata->'children'->>0) AND v."expiresAt">now()
    LEFT JOIN "Verification" mail ON mail.id=${resultDeliveryPrefix}||(a.metadata->'children'->>0)
    WHERE a.action='studio.render.batch.admitted'
      AND coalesce(mail.value::jsonb->>'status','') NOT IN ('accepted','failed')
      AND coalesce((mail.value::jsonb->>'nextRetryAt')::timestamptz,now())<=now()
      AND EXISTS(SELECT FROM "RenderJob" j WHERE j."workspaceId"=a."workspaceId" AND a.metadata->'children' ? j.id AND j.state='SUCCEEDED')
      AND NOT EXISTS(SELECT FROM "RenderJob" j LEFT JOIN "RetailSupplierAttempt" r ON r."jobId"=j.id
        WHERE j."workspaceId"=a."workspaceId" AND a.metadata->'children' ? j.id AND (j.state IN ('QUEUED','RUNNING') OR r.state='UNCERTAIN'))
      AND NOT EXISTS(SELECT FROM "GuestStudioAttempt" g WHERE a.metadata->'children' ? g."jobId" AND g."deliveredAt" IS NOT NULL)
    ORDER BY a."occurredAt" LIMIT 3`;
  const sent=await Promise.all(pending.map(async row=>
    sendReadyGuestBatch(db,row.metadata,row.workspaceId,await batchStatus(db,row.metadata),secret).catch(()=>"unavailable")));
  return sent.filter(result=>result==="sent").length;
}

export async function refreshResultDeliveryStatus(db:PrismaClient,read=studioMailStatus) {
  const pending = await db.$queryRaw<{id:string;value:string}[]>`
    WITH mail AS MATERIALIZED (
      SELECT id,value,"updatedAt" FROM "Verification" WHERE starts_with(id,${resultDeliveryPrefix}) AND "expiresAt">now()
    )
    SELECT id,value FROM mail WHERE value::jsonb->>'status'='accepted' AND value::jsonb ? 'providerMessageId'
      AND coalesce(value::jsonb->>'providerStatus','') NOT IN ('delivered','bounced','complained','failed','suppressed')
      AND coalesce((value::jsonb->>'providerCheckedAt')::timestamptz,now()-interval '30 minutes')<
        now()-make_interval(secs=>${nextStatusCheck/1000}::int)
    ORDER BY "updatedAt" LIMIT 3`;
  const checked=await Promise.all(pending.map(async row=>{
    const state=JSON.parse(row.value) as DeliveryRecord;
    if (!state.providerMessageId) return 0;
    const providerStatus=await read(state.providerMessageId).catch(()=>undefined);
    const updated={...state,providerStatus:providerStatus ?? state.providerStatus,providerCheckedAt:new Date().toISOString()};
    const {count}=await db.verification.updateMany({where:{id:row.id,value:row.value},data:{value:JSON.stringify(updated)}});
    return count;
  }));
  return checked.reduce((sum,count)=>sum+count,0);
}

export async function expireResultMailRecords(db:PrismaClient) {
  return db.$executeRaw`DELETE FROM "Verification" WHERE id IN (SELECT id FROM "Verification"
    WHERE "expiresAt"<=NOW() AND (starts_with(id,${renderContactPrefix}) OR starts_with(id,${managementPrefix})
      OR starts_with(id,${resultDeliveryPrefix}) OR starts_with(id,${renderBriefPrefix}))
    ORDER BY "expiresAt" LIMIT 100 FOR UPDATE SKIP LOCKED)`;
}
