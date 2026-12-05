import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { galleryWatermarkPolicy, renderMasterIntentId } from "../lib/render-output-policy.ts";
import { guestRenderRatios, maxRenderBatch, maxRenderInputs } from "../lib/render-entitlement.ts";
import { imageInputPermission, renderConsentVersion } from "../lib/render-processing-consent.ts";
import { assertFundedStill, jobIdPattern, parseRender, RenderError } from "./mnml.ts";
import { dispatchJob, renderAssets, reserveJob, syncJob, type Actor, type Config } from "./studio-jobs.ts";
import { lockStudioExposure } from "./studio-daily-cost.ts";
import { verifyTestRenderQuote } from "./mnml-test-quote.ts";
import { providerDailyFunding } from "./retail-render-budget.ts";
import { draftProjectPrefix, guestScopeCheck, studioMailbox } from "./guest-studio.ts";
import { ownedProjectHistory, renderSourceRevisions, reworkLineage, type SourceRevision } from "./studio-render-source.ts";
import { refinementVersion, renderBriefPrefix, snapshotHash as hash, type RenderConsent } from "./studio-render-consent.ts";
import { projectRequirementsLimit, providerProjectBrief, revisionBriefLimit } from "../lib/studio-project-brief.ts";

const batchAction = "studio.render.batch.admitted";
export const guestRenderUnitPrice = 99000;
export const guestRenderPolicy = "guest-owned-mnml-v1";
const eventId = (id: string) => "studio-batch:" + id;
type Manifest = {
  requestId: string;
  principal: string;
  session: string;
  source: (Pick<SourceRevision,"id"|"digest"> & Partial<SourceRevision>)[];
  prompt?: string;
  ratio: string;
  model: "fast";
  count: number;
  policy: typeof guestRenderPolicy;
  quote: number;
  supplierScope?: string;
  refinedPrompt?: string;
  promptVersion?: string;
  briefRecord?: "v1";
  effectivePromptHash?: string;
  consent?: RenderConsent;
  lineage?: NonNullable<Awaited<ReturnType<typeof reworkLineage>>>;
};
export type Batch = { manifest: Manifest; children: string[]; digest: string; budget: string; projectId: string };

export function guestBatchRequest(value: Record<string,unknown>) {
  const { id, prompt, ratio, count, ids, declaration, parent, requirements, historyRevision } = value;
  if (typeof id !== "string" || !jobIdPattern.test(id) ||
      typeof prompt !== "string" || prompt.trim().length < 3 || prompt.length > 4000 ||
      typeof ratio !== "string" || !guestRenderRatios.some(item => item === ratio) ||
      typeof count !== "number" || !Number.isSafeInteger(count) || count < 1 || count > maxRenderBatch ||
      !Array.isArray(ids) || ids.length > maxRenderInputs ||
      ids.some(item => typeof item !== "string" || !jobIdPattern.test(item)) || new Set(ids).size !== ids.length ||
      value.model !== "fast" || (value.permission !== imageInputPermission && value.permission !== guestRenderPolicy) || declaration !== renderConsentVersion ||
      (parent!==undefined && (typeof parent!=="string" || !jobIdPattern.test(parent))) ||
      (requirements!==undefined && (typeof requirements!=="string" || requirements.length>projectRequirementsLimit)) ||
      (historyRevision!==undefined && (!parent || typeof historyRevision!=="string" || !/^[a-f0-9]{64}$/.test(historyRevision))) ||
      Object.keys(value).some(key => !["id","prompt","ratio","count","ids","model","permission","declaration","parent","requirements","historyRevision"].includes(key)))
    throw new RenderError(400,"Invalid render manifest or processing permission");
  const notes=typeof requirements==="string" ? requirements.trim() : "";
  if ((notes || historyRevision) && prompt.trim().length>revisionBriefLimit)
    throw new RenderError(400,"Shorten the current request to include project context");
  return {id,prompt:prompt.trim(),ratio,count,ids:ids as string[],declaration,...(parent ? {parent} : {}),
    ...(notes ? {requirements:notes} : {}),...(historyRevision ? {historyRevision} : {})};
}

export async function verifiedProjectHistory(db:Pick<PrismaClient,"$queryRaw">,
  input:Pick<ReturnType<typeof guestBatchRequest>,"parent"|"historyRevision">, principal:string) {
  if (!input.parent || !input.historyRevision) return [];
  const history=await ownedProjectHistory(db,input.parent,principal);
  if (history.revision!==input.historyRevision)
    throw new RenderError(409,"Earlier changes are no longer available. Reopen the saved draft or render without them.");
  return history.entries.map(entry=>entry.brief);
}

function childId(id: string, ordinal: number) {
  const value = hash(["studio-child-v1",id,ordinal]);
  return value.slice(0,8)+"-"+value.slice(8,12)+"-4"+value.slice(13,16)+"-8"+value.slice(17,20)+"-"+value.slice(20,32);
}

export const childContactId = (requestId:string) => childId(requestId,0);

type PrivateBrief={prompt:string;refinedPrompt?:string;effectivePrompt?:string;requirements?:string;providerBrief?:string};
type BatchReader=Pick<PrismaClient,"verification">;

async function readBatchBrief(db:BatchReader,manifest:Manifest):Promise<PrivateBrief|undefined> {
  if (manifest.briefRecord!=="v1") return typeof manifest.prompt==="string"
    ? {prompt:manifest.prompt,refinedPrompt:manifest.refinedPrompt} : undefined;
  const record=await db.verification.findFirst({where:{id:renderBriefPrefix+manifest.requestId,expiresAt:{gt:new Date()}},
    select:{value:true}});
  if (!record) return undefined;
  const saved=JSON.parse(record.value) as PrivateBrief;
  return hash(saved.prompt)===manifest.consent?.briefRevision && hash(saved.effectivePrompt ?? null)===manifest.effectivePromptHash &&
    (saved.requirements ? hash(saved.requirements) : undefined)===manifest.consent?.requirementsRevision
    ? saved : undefined;
}

function childBrief(batch: Batch, id: string, text:PrivateBrief) {
  const manifest = batch.manifest;
  const ids = manifest.source.map(item=>item.id);
  const brief = parseRender({id,projectId:batch.projectId,sourceAssetId:ids[0] ?? null,referenceIds:ids.slice(1),
    toolId:"room-reimagination",workflow:ids.length ? "design" : "concept",
    engine:manifest.model,values:manifest.ratio === "Auto" ? {} : {ratio:manifest.ratio},
    prompt:text.providerBrief ?? text.refinedPrompt ?? text.prompt,consent:true},true);
  assertFundedStill(brief);
  if (text.effectivePrompt!==undefined && brief.fields.prompt!==text.effectivePrompt)
    throw new RenderError(409,"The admitted provider brief changed");
  // The private brief lives in a time-limited record. Keep metadata and model
  // settings in the job while excluding text from the append-only audit trail.
  const fields={...brief.snapshot.resolved.fields};
  delete fields.prompt;
  return {...brief,hash:hash([batch.digest,id,brief.hash]),snapshot:{...brief.snapshot,outputPolicy:galleryWatermarkPolicy,
    requested:{...brief.snapshot.requested,prompt:""},resolved:{...brief.snapshot.resolved,fields},
    batch:batch.children[0],manifestDigest:batch.digest,
    ...(manifest.lineage ?? {})}};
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
  input:ReturnType<typeof guestBatchRequest>, consume:(tx:Prisma.TransactionClient)=>Promise<void>, consent:RenderConsent, refinedPrompt?:string) {
  if (!actor.guest || config.fundingSource !== "noncommercial" || config.quoteMicrousd !== guestRenderUnitPrice)
    throw new RenderError(403,"Guest funding unavailable");
  const guest=actor.guest;
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${eventId(input.id)},0))`;
    await guestScopeCheck(tx,guest,actor.workspaceId,projectId);
    if (await studioMailbox(tx,guest.mailboxToken)!==principal) throw new RenderError(403,"Verified mailbox required");
    const source=await renderSourceRevisions(tx,{workspaceId:actor.workspaceId,projectId},input.ids,principal);
    const lineage=await reworkLineage(tx,{workspaceId:actor.workspaceId,projectId},principal,source,input.parent);
    if (consent.version!==renderConsentVersion || consent.sourceRevision!==hash(source) ||
      consent.briefRevision!==hash(input.prompt) || consent.lineageRevision!==hash(lineage) ||
      consent.requirementsRevision!==(input.requirements ? hash(input.requirements) : undefined) ||
      consent.historyRevision!==input.historyRevision)
      throw new RenderError(403,"Consent no longer matches this render");
    const manifest:Manifest={requestId:input.id,principal,session:guest.sessionHash,source,ratio:input.ratio,
      model:"fast",count:input.count,policy:guestRenderPolicy,quote:guestRenderUnitPrice,supplierScope:consent.scope,consent,
      briefRecord:"v1",...(lineage ? {lineage} : {}),...(refinedPrompt ? {promptVersion:refinementVersion} : {})};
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
    const history=await verifiedProjectHistory(tx,input,principal);
    await consume(tx);
    const batch:Batch={manifest,digest:"",budget:config.campaignId,projectId,
      children:Array.from({length:input.count},(_,ordinal)=>childId(input.id,ordinal))};
    const text:PrivateBrief={prompt:input.prompt,...(refinedPrompt ? {refinedPrompt} : {}),
      ...(input.requirements ? {requirements:input.requirements} : {}),
      ...(input.requirements || history.length ? {providerBrief:providerProjectBrief(input.prompt,input.requirements ?? "",history,refinedPrompt)} : {})};
    const effective=childBrief(batch,batch.children[0],text).fields.prompt;
    if (typeof effective!=="string" || !effective.trim()) throw new RenderError(422,"The render brief is unavailable");
    text.effectivePrompt=effective;
    manifest.effectivePromptHash=hash(effective);
    batch.digest=hash(manifest);
    const briefId=renderBriefPrefix+input.id;
    await tx.verification.create({data:{id:briefId,identifier:briefId,value:JSON.stringify(text),
      expiresAt:new Date(Date.now()+30*86400_000)}});
    for (const id of batch.children) await reserveJob(tx,config,actor,childBrief(batch,id,text));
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
  const {prompt,ratio,count,source,consent}=batch.manifest;
  const identical=consent ? hash(input.prompt)===consent.briefRevision : input.prompt===prompt;
  if (!identical || input.ratio!==ratio || input.count!==count || input.parent!==batch.manifest.lineage?.parentRenderId ||
      hash(input.ids)!==hash(source.map(asset=>asset.id)) ||
      consent?.requirementsRevision!==(input.requirements ? hash(input.requirements) : undefined) ||
      consent?.historyRevision!==input.historyRevision)
    throw new RenderError(409,"Batch key is already bound to another request");
}

export async function batchStatus(db:PrismaClient,batch:Batch) {
  const text=await readBatchBrief(db,batch.manifest);
  const jobs=await db.renderJob.findMany({where:{id:{in:batch.children},projectId:batch.projectId},
    select:{id:true,state:true,createdAt:true,outputAssetId:true,sourceAssetId:true,retailAttempt:{select:{state:true}}}});
  const readyIds=jobs.flatMap(job=>job.state==="SUCCEEDED" && job.outputAssetId ? [job.outputAssetId] : []);
  const assets=await db.asset.findMany({where:{id:{in:readyIds},projectId:batch.projectId,state:"VALIDATED"},
    select:{id:true,width:true,height:true}});
  const preparingIds=jobs.flatMap(job=>job.state==="RUNNING" && job.outputAssetId ? [renderMasterIntentId(job.outputAssetId)] : []);
  const history=await db.auditEvent.findMany({where:{id:{in:[...preparingIds,...assets.map(asset=>"studio-private-ready:"+asset.id)]}},
    select:{action:true,targetId:true,occurredAt:true}});
  return batch.children.map(id=>{
    const job=jobs.find(item=>item.id===id);
    const asset=assets.find(item=>item.id===job?.outputAssetId);
    const available=history.find(item=>item.action==="studio.result.private-ready" && item.targetId===asset?.id);
    const expiresAt=available && new Date(+available.occurredAt+30*86400000);
    const visible=asset && expiresAt && +expiresAt>Date.now();
    const stage=job?.state==="RUNNING" ? history.some(item=>item.action==="render.master.prepared" &&
      item.targetId===job.outputAssetId) ? "finishing" : "generating" : job?.state==="QUEUED" ? "preparing" : undefined;
    return {id,state:job?.state==="QUEUED" && job.retailAttempt?.state==="UNCERTAIN" ? "UNCERTAIN" : job?.state ?? "FAILED",
      asset:visible ? asset.id : null,source:job?.sourceAssetId,hasInput:Boolean(job?.sourceAssetId),
      width:visible ? asset.width : null,height:visible ? asset.height : null,createdAt:job?.createdAt,expiresAt,
      stage,ratio:batch.manifest.ratio,brief:text?.prompt,refined:text?.refinedPrompt,
      model:"Prajñā Lite",tool:"room-reimagination"};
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
    if (await verifyQuote(config.key,fetch,Math.max(0,batch.manifest.source.length-1),1,batch.budget===providerDailyFunding)!==batch.manifest.quote)
      throw new RenderError(503,"Provider price changed");
    const text=await readBatchBrief(db,batch.manifest);
    if (!text) throw new RenderError(410,"The private brief is no longer available");
    const brief=childBrief(batch,queued.id,text);
    const assets=await renderAssets(db,actor,brief);
    try {
      await dispatchJob(db,config,actor,brief,queued,assets,io,async tx=>{
        const actual=await renderSourceRevisions(tx,{workspaceId:actor.workspaceId,projectId:batch.projectId},
          batch.manifest.source.map(asset=>asset.id),batch.manifest.principal);
        const revisions=batch.manifest.consent ? actual : actual.map(({id,digest})=>({id,digest}));
        if (hash(revisions)!==hash(batch.manifest.source)) throw new RenderError(403,"Source revision changed");
        const lineage=await reworkLineage(tx,{workspaceId:actor.workspaceId,projectId:batch.projectId},
          batch.manifest.principal,actual,batch.manifest.lineage?.parentRenderId);
        if (hash(lineage)!==hash(batch.manifest.lineage ?? null)) throw new RenderError(403,"Parent render is unavailable");
        await verifiedProjectHistory(tx,{parent:batch.manifest.lineage?.parentRenderId,
          historyRevision:batch.manifest.consent?.historyRevision},batch.manifest.principal);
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
    JOIN "GuestStudioSession" s ON s."keyHash"=g."sessionHash" AND (s."expiresAt">now() OR EXISTS(
      SELECT FROM "Verification" renewal WHERE renewal.id=${draftProjectPrefix}||s."keyHash" AND renewal."expiresAt">now()))
    JOIN "AuditEvent" e ON e.action=${batchAction} AND e."workspaceId"=j."workspaceId"
      AND e.metadata->>'digest'=j."submissionSettings"->>'manifestDigest' AND (e.metadata->'children') ? j.id
    WHERE r."budgetId" IS NOT DISTINCT FROM ${config.campaignId===providerDailyFunding ? null : config.campaignId}::text AND (
      j.state='RUNNING' OR (j.state='QUEUED' AND r.state='RESERVED'
        AND j."createdAt">((clock_timestamp() AT TIME ZONE 'UTC')-interval '23 hours')))
    ORDER BY j."updatedAt",j.id LIMIT 1`;
  if (!candidate) return false;
  await advanceGuestBatch(db,config,{workspaceId:candidate.workspaceId,userId:"",
    guest:{sessionHash:candidate.metadata.manifest.session,ipHash:candidate.ipHash}},candidate.metadata,true);
  return true;
}
