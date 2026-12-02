import { createHash } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { galleryWatermarkPolicy } from "../lib/render-output-policy.ts";
import { guestRenderRatios, maxRenderBatch, maxRenderInputs } from "../lib/render-entitlement.ts";
import { assertFundedStill, jobIdPattern, parseRender, RenderError } from "./mnml.ts";
import { dispatchJob, renderAssets, reserveJob, syncJob, type Actor, type Config } from "./studio-jobs.ts";
import { lockStudioExposure } from "./studio-daily-cost.ts";
import { verifyTestRenderQuote } from "./mnml-test-quote.ts";
import { guestScopeCheck, studioMailbox } from "./guest-studio.ts";

const batchAction = "studio.render.batch.admitted";
export const guestRenderUnitPrice = 99000;
export const guestRenderPolicy = "guest-owned-mnml-v1";
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const eventId = (id: string) => "studio-batch:" + id;
type AssetRevision = {id:string; digest:string};
type Manifest = {
  requestId: string;
  principal: string;
  session: string;
  source: AssetRevision[];
  prompt: string;
  ratio: string;
  model: "fast";
  count: number;
  policy: typeof guestRenderPolicy;
  quote: number;
  supplierScope?: string;
  refinedPrompt?: string;
};
export type Batch = { manifest: Manifest; children: string[]; digest: string; budget: string; projectId: string };

export function guestBatchRequest(value: Record<string,unknown>) {
  const { id, prompt, ratio, count, ids } = value;
  if (typeof id !== "string" || !jobIdPattern.test(id) ||
      typeof prompt !== "string" || prompt.trim().length < 3 || prompt.length > 4000 ||
      typeof ratio !== "string" || !guestRenderRatios.some(item => item === ratio) ||
      typeof count !== "number" || !Number.isSafeInteger(count) || count < 1 || count > maxRenderBatch ||
      !Array.isArray(ids) || ids.length > maxRenderInputs ||
      ids.some(item => typeof item !== "string" || !jobIdPattern.test(item)) || new Set(ids).size !== ids.length ||
      value.model !== "fast" || value.permission !== guestRenderPolicy ||
      Object.keys(value).some(key => !["id","prompt","ratio","count","ids","model","permission"].includes(key)))
    throw new RenderError(400,"Invalid render manifest or processing permission");
  return {id,prompt:prompt.trim(),ratio,count,ids:ids as string[]};
}

function childId(id: string, ordinal: number) {
  const value = hash(["studio-child-v1",id,ordinal]);
  return value.slice(0,8)+"-"+value.slice(8,12)+"-4"+value.slice(13,16)+"-8"+value.slice(17,20)+"-"+value.slice(20,32);
}

export const childContactId = (requestId:string) => childId(requestId,0);

function childBrief(batch: Batch, id: string) {
  const manifest = batch.manifest;
  const ids = manifest.source.map(item=>item.id);
  const brief = parseRender({id,projectId:batch.projectId,sourceAssetId:ids[0] ?? null,referenceIds:ids.slice(1),
    toolId:"room-reimagination",workflow:ids.length ? "design" : "concept",
    engine:manifest.model,values:manifest.ratio === "Auto" ? {} : {ratio:manifest.ratio},
    prompt:manifest.refinedPrompt ?? manifest.prompt,consent:true},true);
  assertFundedStill(brief);
  return {...brief,hash:hash([batch.digest,id,brief.hash]),snapshot:{...brief.snapshot,outputPolicy:galleryWatermarkPolicy,batch:batch.children[0],manifestDigest:batch.digest}};
}

type ReadRepo = Pick<PrismaClient,"asset"|"auditEvent"|"$queryRaw">;
async function revisions(db:ReadRepo, actor:Actor, projectId:string, ids:string[], principal:string) {
  if (!ids.length) return [];
  const rows = await db.$queryRaw<{id:string;digest:string}[]>`
    SELECT a.id,a.sha256 AS digest FROM "Asset" a
    JOIN "AuditEvent" d ON d.id='studio-declaration:'||a.id AND d."workspaceId"=a."workspaceId"
    WHERE a.id IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb))
      AND a."workspaceId"=${actor.workspaceId} AND a."projectId"=${projectId}
      AND a."ownerId" IS NULL AND a.state='VALIDATED' AND a.origin='USER' AND a.sha256 IS NOT NULL
      AND d.action='studio.source.declared' AND d.metadata->>'principal'=${principal}
      AND d.metadata->>'workingHash'=a.sha256 AND d.metadata->>'basis'='SELF_DECLARED'
      AND EXISTS(SELECT FROM "AssetVersion" v WHERE v."assetId"=a.id AND v."workspaceId"=a."workspaceId"
        AND v.version=1 AND v.sha256=a.sha256 AND v."privateObjectKey"=a."privateObjectKey")
    ORDER BY a.id FOR SHARE OF a`;
  if (rows.length !== ids.length) throw new RenderError(403,"Image rights or source revision unavailable");
  return ids.map(id => rows.find(row=>row.id===id)!);
}

export const guestDispatchControl = "studio.guest.dispatch.control";
export async function guestDispatchPaused(db:Pick<PrismaClient,"auditEvent">) {
  const event=await db.auditEvent.findFirst({where:{action:guestDispatchControl,targetId:"global"},
    orderBy:[{occurredAt:"desc"},{id:"desc"}],select:{metadata:true}});
  return (event?.metadata as {paused?:boolean}|null)?.paused===true;
}

async function assertGuestDispatch(tx: Prisma.TransactionClient) {
  // Existing quota reservations acquire the mailbox lock before the company lock.
  // This check is called once admission has acquired both locks.
  await lockStudioExposure(tx);
  if (await guestDispatchPaused(tx)) throw new RenderError(503,"Guest rendering is paused");
}

export async function admitGuestBatch(db:PrismaClient, config:Config, actor:Actor, projectId:string, principal:string,
  input:ReturnType<typeof guestBatchRequest>, consume:(tx:Prisma.TransactionClient)=>Promise<void>, supplierScope?:string, refinedPrompt?:string) {
  if (!actor.guest || config.fundingSource !== "noncommercial" || config.quoteMicrousd !== guestRenderUnitPrice)
    throw new RenderError(403,"Guest funding unavailable");
  const guest=actor.guest;
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${eventId(input.id)},0))`;
    await guestScopeCheck(tx,guest,actor.workspaceId,projectId);
    if (await studioMailbox(tx,guest.mailboxToken)!==principal) throw new RenderError(403,"Verified mailbox required");
    const source=await revisions(tx,actor,projectId,input.ids,principal);
    const manifest:Manifest={requestId:input.id,principal,session:guest.sessionHash,source,prompt:input.prompt,ratio:input.ratio,
      model:"fast",count:input.count,policy:guestRenderPolicy,quote:guestRenderUnitPrice, ...(supplierScope ? {supplierScope} : {}), ...(refinedPrompt ? {refinedPrompt} : {})};
    const digest=hash(manifest);
    const prior=await tx.auditEvent.findUnique({where:{id:eventId(input.id)}});
    if (prior) {
      if (prior.workspaceId!==actor.workspaceId || prior.action!==batchAction ||
          !(prior.metadata as Batch | null))
        throw new RenderError(409,"Batch key is already bound to another request");
      const saved=prior.metadata as Batch;
      checkBatchReplay(saved,input);
      if (saved.manifest.principal!==principal || saved.manifest.session!==guest.sessionHash || hash(saved.manifest.source)!==hash(source))
        throw new RenderError(409,"Batch key is already bound to another request");
      return input.id;
    }
    await consume(tx);
    const batch:Batch={manifest,digest,budget:config.campaignId,projectId,
      children:Array.from({length:input.count},(_,ordinal)=>childId(input.id,ordinal))};
    for (const id of batch.children) await reserveJob(tx,config,actor,childBrief(batch,id));
    await assertGuestDispatch(tx);
    await tx.auditEvent.create({data:{id:eventId(input.id),action:batchAction,targetType:"project",targetId:projectId,
      workspaceId:actor.workspaceId,metadata:batch}});
    return input.id;
  },{timeout:20000});
}

export async function findOwnedGuestBatch(db:PrismaClient, actor:Actor, projectId:string, principal:string, id:string) {
  const row=await db.auditEvent.findFirst({where:{id:eventId(id),action:batchAction,workspaceId:actor.workspaceId,targetId:projectId}});
  const batch=row?.metadata as Batch | undefined;
  return batch?.manifest.principal===principal && batch.manifest.session===actor.guest?.sessionHash ? batch : null;
}

export async function ownedGuestBatch(...scope:Parameters<typeof findOwnedGuestBatch>) {
  const batch=await findOwnedGuestBatch(...scope);
  if (!batch) throw new RenderError(404,"Private batch unavailable");
  return batch;
}

export function checkBatchReplay(batch:Batch,input:ReturnType<typeof guestBatchRequest>) {
  const {prompt,ratio,count,source}=batch.manifest;
  if (input.prompt!==prompt || input.ratio!==ratio || input.count!==count ||
      hash(input.ids)!==hash(source.map(asset=>asset.id)))
    throw new RenderError(409,"Batch key is already bound to another request");
}

export async function batchStatus(db:PrismaClient,batch:Batch) {
  const jobs=await db.renderJob.findMany({where:{id:{in:batch.children},projectId:batch.projectId},
    select:{id:true,state:true,outputAssetId:true,sourceAssetId:true,retailAttempt:{select:{state:true}}}});
  return batch.children.map(id=>{
    const job=jobs.find(item=>item.id===id);
    return {id,state:job?.state==="QUEUED" && job.retailAttempt?.state==="UNCERTAIN" ? "UNCERTAIN" : job?.state ?? "FAILED",
      asset:job?.state==="SUCCEEDED"?job.outputAssetId:null,source:job?.sourceAssetId};
  });
}

export async function advanceGuestBatch(db:PrismaClient,config:Config,actor:Actor,batch:Batch,allowDispatch:boolean,
  io?: Parameters<typeof dispatchJob>[6], verifyQuote = verifyTestRenderQuote) {
  const candidates=await db.renderJob.findMany({where:{id:{in:batch.children},projectId:batch.projectId,state:{in:["QUEUED","RUNNING"]}},
    include:{retailAttempt:true},orderBy:{updatedAt:"asc"}});
  const running=candidates.find(job=>job.state==="RUNNING");
  if (running) {
    const next=await syncJob(db,config.key,actor,batch.projectId,running.id,io);
    if (next.state==="RUNNING") return batchStatus(db,batch);
  }
  // Only one child is started per request. Earlier reserved exposure remains charged against
  // the current global cap when dispatch happens after the original Oslo admission day.
  const queued=candidates.find(job=>job.state==="QUEUED" && job.retailAttempt?.state==="RESERVED");
  if (queued && allowDispatch && batch.budget===config.campaignId && !await guestDispatchPaused(db)) {
    if (await verifyQuote(config.key,fetch,Math.max(0,batch.manifest.source.length-1))!==batch.manifest.quote)
      throw new RenderError(503,"Provider price changed");
    const brief=childBrief(batch,queued.id);
    const assets=await renderAssets(db,actor,brief);
    try {
      await dispatchJob(db,config,actor,brief,queued,assets,io,async tx=>{
        const actual=await revisions(tx,actor,batch.projectId,batch.manifest.source.map(asset=>asset.id),batch.manifest.principal);
        if (hash(actual)!==hash(batch.manifest.source)) throw new RenderError(403,"Source revision changed");
        await assertGuestDispatch(tx);
      });
    } catch (error) {
      if (error instanceof RenderError && !error.confirmedRejection) throw error;
      // A network ambiguity stays UNCERTAIN. A confirmed rejection is already settled.
    }
  }
  return batchStatus(db,batch);
}

// Release only holds that never reached the durable dispatch claim.
export async function expireUnclaimedGuestJob(db:PrismaClient) {
  return db.$transaction(async tx=>{
    await lockStudioExposure(tx);
    const [job]=await tx.$queryRaw<{id:string;workspaceId:string}[]>`
      SELECT j.id,j."workspaceId" FROM "RenderJob" j JOIN "RetailSupplierAttempt" r ON r."jobId"=j.id
      WHERE j.state='QUEUED' AND j."providerJobId" IS NULL AND r.state='RESERVED'
        AND j."submissionSettings" ? 'manifestDigest'
        AND j."createdAt"<((clock_timestamp() AT TIME ZONE 'UTC')-interval '23 hours')
      ORDER BY j."createdAt",j.id LIMIT 1 FOR UPDATE OF r,j SKIP LOCKED`;
    if (!job) return false;
    await tx.retailSupplierAttempt.update({where:{jobId:job.id},data:{state:"SETTLED",settledMicrousd:0}});
    await tx.renderJob.update({where:{id:job.id},data:{state:"CANCELLED"}});
    await tx.auditEvent.create({data:{workspaceId:job.workspaceId,action:"studio.guest.unclaimed.expired",
      targetType:"renderJob",targetId:job.id}});
    return true;
  });
}

export async function advanceQueuedGuestBatch(db:PrismaClient, config:Config) {
  const [candidate]=await db.$queryRaw<{workspaceId:string;metadata:Batch;ipHash:string}[]>`
    SELECT e."workspaceId",e.metadata,g."ipHash"
    FROM "RenderJob" j JOIN "RetailSupplierAttempt" r ON r."jobId"=j.id
    JOIN "GuestStudioAttempt" g ON g."jobId"=j.id
    JOIN "GuestStudioSession" s ON s."keyHash"=g."sessionHash" AND s."expiresAt">now()
    JOIN "AuditEvent" e ON e.action=${batchAction} AND e."workspaceId"=j."workspaceId"
      AND e.metadata->>'digest'=j."submissionSettings"->>'manifestDigest' AND (e.metadata->'children') ? j.id
    WHERE r."budgetId"=${config.campaignId} AND (
      j.state='RUNNING' OR (j.state='QUEUED' AND r.state='RESERVED'
        AND j."createdAt">((clock_timestamp() AT TIME ZONE 'UTC')-interval '23 hours')))
    ORDER BY j."updatedAt",j.id LIMIT 1`;
  if (!candidate) return false;
  await advanceGuestBatch(db,config,{workspaceId:candidate.workspaceId,userId:"",
    guest:{sessionHash:candidate.metadata.manifest.session,ipHash:candidate.ipHash}},candidate.metadata,true);
  return true;
}
