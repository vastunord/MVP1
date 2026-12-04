import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { get } from "@vercel/blob";
import sharp from "sharp";
import type { Prisma, PrismaClient, RenderJob } from "@/generated/prisma/client";
import type { RenderStatus } from "@/lib/studio-render";
import {
  RenderError,
  checkRender,
  signedOutput,
  submitRender,
  type RenderBrief,
} from "./mnml.ts";
import { isStudioMp4 } from "./studio-video.ts";
import { brandGalleryRender, verifiedRenderQr } from "./render-brand-export.ts";
import { brandRender } from "./render-watermark.ts";
import { galleryExportTransform, galleryWatermarkPolicy, currentRenderWatermark, hasRenderWatermark, paidRenderPolicy, renderWatermarkPolicy, renderMasterKey, requiresRenderDisclosure } from "../lib/render-output-policy.ts";
import { masterMetadata, outputHash, privateRenderObject, readMasterIntent, recordExportRetry, saveRenderMaster, storedRenderMaster, writePrivateRenderObject } from "./render-version-storage.ts";
import { privateReadyId } from "./private-result-expiry.ts";
import { checkStudioExposure } from "./studio-daily-cost.ts";
import { reserveTestRender } from "./test-render-budget.ts";
import { reserveSubscriptionUsage } from "./billing-usage.ts";
import { claimRetailSupply, providerDailyFunding, reserveRetailSupply, type RenderFundingSource } from "./retail-render-budget.ts";
import { applyRenderStatement } from "./render-settlement.ts";
import { confirmGuestDispatch, guestScopeCheck, reserveGuestAttempt, reserveMemberFreeRender, type GuestScope } from "./guest-studio.ts";

export type Config = { key: string; campaignId: string; quoteMicrousd: number; fundingSource?: RenderFundingSource; allowanceSecret?: string };
export type Actor = { userId: string; workspaceId: string; guest?: GuestScope; memberSession?:string };
function status(row: RenderJob): RenderStatus {
  return {
    id: row.id,
    toolId: row.toolId,
    createdAt: row.createdAt.toISOString(),
    state: row.state,
    sourceAssetId: row.sourceAssetId,
    outputAssetId: row.state === "SUCCEEDED" ? row.outputAssetId : null,
    media: row.outputMedia === "video" ? "video" : "image",
    waitingForSubmission: row.state === "QUEUED" && !row.providerJobId,
    submissionSettings: row.submissionSettings,
  };
}
async function readBytes(
  stream: ReadableStream<Uint8Array> | null,
  limit: number,
) {
  if (!stream) throw new RenderError(502, "Image unavailable");
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > limit)
        throw new RenderError(413, "Image exceeds the processing limit");
      parts.push(value);
    }
  } finally {
    await reader.cancel();
  }
  return Buffer.concat(parts);
}

const services = {
  submit: submitRender,
  check: checkRender,
  readOutput: privateRenderObject,
  fetchFile: (url: URL) =>
    fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    }),
  async readSource(key: string, mime: string) {
    const result = await get(key, {
      access: "private",
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    if (!result || !result.stream)
      throw new RenderError(404, "Source file unavailable");
    // Saved renders may exceed the incoming multipart limit for uploaded files.
    const bytes = await readBytes(result.stream, 15_000_000);
    return "data:" + mime + ";base64," + bytes.toString("base64");
  },
  writeOutput:writePrivateRenderObject,
};
type JobServices = Omit<typeof services,"readOutput"> & {readOutput?:typeof privateRenderObject};
export async function startJob(
  db: PrismaClient,
  config: Config,
  actor: Actor,
  brief: RenderBrief,
  io: JobServices = services,
) {
  if (actor.guest) await guestScopeCheck(db,actor.guest,actor.workspaceId,brief.projectId);
  const assets = await renderAssets(db,actor,brief);
  const job = await db.$transaction(tx => reserveJob(tx, config, actor, brief));
  return dispatchJob(db,config,actor,brief,job,assets,io);
}

export async function renderAssets(db: Pick<PrismaClient,"asset">, actor: Actor, brief: RenderBrief) {
  const scope = { workspaceId: actor.workspaceId, projectId: brief.projectId };
  const assetIds = brief.sourceAssetId
    ? [brief.sourceAssetId, ...brief.referenceIds]
    : [];
  const assets = await db.asset.findMany({
    where: {
      id: { in: assetIds },
      ...scope,
      ownerId: actor.guest ? null : actor.userId,
      origin: "USER",
      state: "VALIDATED",
      mimeType: { in: ["image/webp", "image/jpeg", "image/png"] },
    },
  });
  if (assets.length !== assetIds.length)
    throw new RenderError(404, "Image unavailable in this project");
  // MNML accepts at most 15 MB per image; reject before creating a job or
  // sending any provider request, including for style reference images.
  if (
    (brief.endpoint === "renders" || brief.endpoint === "videos") &&
    assets.some((asset) => asset.byteSize > 15_000_000)
  )
    throw new RenderError(413, "MNML accepts images up to 15 MB");
  return assetIds.map(id => assets.find(asset => asset.id === id)!);
}

export async function reserveJob(tx: Prisma.TransactionClient, config: Config, actor: Actor, brief: RenderBrief) {
  const scope = { workspaceId: actor.workspaceId, projectId: brief.projectId };
  const sponsored = config.fundingSource === "noncommercial";
  const supplierFunded = sponsored || config.fundingSource === "retail";
  if ((actor.guest && !sponsored) || (!actor.guest && config.campaignId===providerDailyFunding) ||
      config.campaignId.startsWith("noncommercial-") !== sponsored)
    throw new RenderError(403, "Rendering allowance does not match its funding source");
  const video = brief.endpoint === "videos";
  // Serialize identical submissions across tabs, reloads and server instances.
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${brief.projectId})::bigint)`;
  const project = await tx.project.findFirst({
    select: { id: true },
    where: {
      id: brief.projectId,
      workspaceId: actor.workspaceId,
      archivedAt: null,
      deletedAt: null,
      workspace: { personalOwnerId: actor.guest ? null : actor.userId },
    },
  });
  if (!project) throw new RenderError(404, "Project unavailable");
  const prior =
    (await tx.renderJob.findUnique({ where: { id: brief.id } })) ??
    (await tx.renderJob.findFirst({
      where: {
        ...scope,
        requestHash: brief.hash,
        state: "QUEUED",
        providerJobId: null,
      },
      orderBy: { createdAt: "asc" },
    }));
  if (actor.guest) await guestScopeCheck(tx,actor.guest,actor.workspaceId,brief.projectId);
  const sponsoredAccount = sponsored && !actor.guest ? await requireVerifiedRenderAccount(tx, actor.userId) : null;
  if (prior) {
    if (
      prior.workspaceId !== scope.workspaceId ||
      prior.projectId !== scope.projectId ||
      prior.requestHash !== brief.hash
    )
      throw new RenderError(
        409,
        "Render request conflicts with an existing request",
      );
    if (supplierFunded) {
      const [reservation] = await tx.$queryRaw<{budgetId:string|null}[]>`SELECT "budgetId" FROM "RetailSupplierAttempt" WHERE "jobId"=${prior.id}`;
      if (reservation?.budgetId !== (config.campaignId===providerDailyFunding ? null : config.campaignId)) throw new RenderError(409, "Existing job belongs to a different allowance");
      return prior;
    }
    const reservation = await tx.testRenderAttempt.findUnique({ where: { id: prior.id } });
    if (!reservation) throw new RenderError(409, "Existing job has no verified test reservation");
    await reserveTestRender(tx, { campaignId: config.campaignId, userId: actor.userId, id: prior.id, requestHash: brief.hash, endpoint: brief.endpoint, model: brief.fields.engine, count: brief.fields.count, quoteMicrousd: config.quoteMicrousd });
    return prior;
  }
  if (!supplierFunded) await reserveTestRender(tx, { campaignId: config.campaignId, userId: actor.userId, id: brief.id, requestHash: brief.hash, endpoint: brief.endpoint, model: brief.fields.engine, count: brief.fields.count, quoteMicrousd: config.quoteMicrousd });
  const created = await tx.renderJob.create({
    data: {
      id: brief.id,
      ...scope,
      toolId: brief.toolId,
      sourceAssetId: brief.sourceAssetId,
      outputAssetId: randomUUID(),
      outputMedia: video ? "video" : "image",
      requestHash: brief.hash,
      submissionSettings: {
        ...brief.snapshot,
        ...(config.fundingSource === "retail" ? { outputPolicy: paidRenderPolicy } : {}),
      } as Prisma.InputJsonValue,
    },
  });
  if (supplierFunded) {
    if (actor.guest) await reserveGuestAttempt(tx,actor.guest,created.id);
    if (sponsoredAccount) await reserveMemberFreeRender(tx,actor,created.id,sponsoredAccount.email,config.allowanceSecret ?? process.env.BETTER_AUTH_SECRET ?? "");
    if (!sponsored) await reserveSubscriptionUsage(tx, actor.userId, created.id, brief.fields.engine);
    await checkStudioExposure(tx);
    await reserveRetailSupply(tx, config.campaignId, created.id, brief.fields.engine, brief.endpoint, brief.fields.count, config.quoteMicrousd);
  }
  await checkStudioExposure(tx);
  await tx.auditEvent.create({ data: {
    workspaceId: actor.workspaceId, actorId: actor.guest ? null : actor.userId, action: "render.processing.authorized",
    targetType: "renderJob", targetId: created.id,
    metadata: { policy: "mnml-private-processing-v1", provider: "MNML", source: brief.sourceAssetId, references: brief.referenceIds,
      ...(actor.memberSession && !actor.guest?{sessionScope:actor.memberSession}:{}) },
  } });
  return created;
}

export async function dispatchJob(
  db: PrismaClient, config: Config, actor: Actor, brief: RenderBrief, job: RenderJob,
  assets: Awaited<ReturnType<typeof renderAssets>>, io: JobServices = services,
  admitted?: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const sponsored = config.fundingSource === "noncommercial";
  const supplierFunded = sponsored || config.fundingSource === "retail";
  if (job.state !== "QUEUED" || job.providerJobId) return status(job);
  if (config.campaignId===providerDailyFunding && (!actor.guest || !admitted))
    throw new RenderError(403,"A verified guest batch is required");
  if (Date.now() - job.createdAt.getTime() > 23 * 3600000)
    throw new RenderError(
      409,
      "Submission window expired; reconcile before retrying",
    );
  const images = await Promise.all(assets.map(asset => io.readSource(asset.privateObjectKey, asset.mimeType)));
  if (admitted && assets.some((asset,index)=>asset.sha256 !== createHash("sha256")
    .update(Buffer.from(images[index].split(",",2)[1] ?? "", "base64")).digest("hex")))
    throw new RenderError(409,"Source revision changed");
  // Claim before the network call. A crash or ambiguous response leaves the
  // reservation uncertain and prevents an automatic second paid submission.
  const claimForDispatch = (client: Pick<Prisma.TransactionClient, "testRenderAttempt">) => client.testRenderAttempt.updateMany({
    where: {
      id: job.id, state: "RESERVED",
      campaign: { active: true, startsAt: { lte: new Date() }, expiresAt: { gt: new Date() },
        testers: { some: { userId: actor.userId } } },
    },
    data: { state: "UNCERTAIN" },
  });
  const claim = await db.$transaction(async tx => {
      if (admitted) {
        await admitted(tx);
        await checkStudioExposure(tx);
      } else {
        await checkStudioExposure(tx,job.id);
      }
      if (supplierFunded) {
        if (actor.guest && !admitted) {
          await guestScopeCheck(tx,actor.guest,actor.workspaceId,brief.projectId);
          await confirmGuestDispatch(tx,actor.guest,job.id);
        }
        else if (sponsored && !actor.guest) await requireVerifiedRenderAccount(tx, actor.userId);
        else if (!sponsored) await reserveSubscriptionUsage(tx, actor.userId, job.id, brief.fields.engine);
        return claimRetailSupply(tx, config.campaignId, job.id);
      }
      return claimForDispatch(tx);
  });
  if (claim.count !== 1)
    throw new RenderError(409, "Submission requires reconciliation before retrying");
  let accepted;
  try {
    accepted = await io.submit(
      config.key,
      { ...brief, id: job.id },
      images[0],
      images.slice(1),
    );
  } catch (error) {
    if (error instanceof RenderError && error.confirmedRejection) {
      await db.$transaction(async (tx) => {
        await tx.renderJob.updateMany({
          where: { id: job.id, state: "QUEUED", providerJobId: null },
          data: { state: "FAILED" },
        });
        if (supplierFunded) await tx.$executeRaw`UPDATE "RetailSupplierAttempt" SET state='SETTLED',"settledMicrousd"=0 WHERE "jobId"=${job.id} AND state='UNCERTAIN'`;
        else await tx.testRenderAttempt.updateMany({
          where: { id: job.id, state: "UNCERTAIN" },
          data: { state: "SETTLED", settledMicrousd: 0 },
        });
      });
    }
    throw error;
  }
  await db.$transaction(async (tx) => {
    const recorded = await tx.renderJob.updateMany({
      where: { id: job.id, providerJobId: null, state: "QUEUED" },
      data: { providerJobId: accepted.id, state: "RUNNING" },
    });
    if (recorded.count) await tx.auditEvent.create({data:{
      id:"studio-provider-accepted:"+job.id,workspaceId:job.workspaceId,action:"studio.provider.accepted",
      targetType:"renderJob",targetId:job.id,
    }});
    // Only settle a reported, bounded charge. Missing or inconsistent prices
    // remain uncertain and consume the full reservation pending reconciliation.
    await applyRenderStatement(tx, job.id, accepted);
  });
  return status(
    await db.renderJob.findUniqueOrThrow({ where: { id: job.id } }),
  );
}

async function requireVerifiedRenderAccount(tx: Prisma.TransactionClient, userId: string) {
  const [account] = await tx.$queryRaw<{email:string}[]>`SELECT email FROM "User"
    WHERE id=${userId} AND "emailVerified" AND "deletionRequestedAt" IS NULL FOR SHARE`;
  if (!account) throw new RenderError(403, "A verified account is required for this rendering allowance");
  return account;
}

export async function projectJobs(
  db: PrismaClient,
  actor: Actor,
  projectId: string,
  toolId?: string,
  jobId?: string,
) {
  const rows = await db.renderJob.findMany({
    where: {
      workspaceId: actor.workspaceId,
      projectId,
      ...(jobId ? { id: jobId } : {}),
      ...(toolId
        ? { toolId, requestHash: { not: null } }
        : { state: "SUCCEEDED", outputAssetId: { not: null } }),
      project: {
        archivedAt: null,
        deletedAt: null,
        workspace: { personalOwnerId: actor.userId },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 12,
  });
  const assetIds = rows.flatMap(row => [row.sourceAssetId, row.outputAssetId].filter((id): id is string => !!id));
  if (!assetIds.length) return rows.map(status);
  const assets = await db.asset.findMany({
    where: { id: { in: assetIds }, workspaceId: actor.workspaceId, projectId, ownerId: actor.userId, state: "VALIDATED" },
    select: { id: true, width: true, height: true, mimeType: true },
  });
  const dimensions = new Map(assets.flatMap(asset => asset.width && asset.height
    ? [[asset.id, { width: asset.width, height: asset.height }] as const] : []));
  return rows.map(row => ({
    ...status(row),
    outputMimeType: assets.find(asset => asset.id === row.outputAssetId)?.mimeType,
    sourceSize: row.sourceAssetId ? dimensions.get(row.sourceAssetId) : undefined,
    outputSize: row.outputAssetId ? dimensions.get(row.outputAssetId) : undefined,
  }));
}

// An operator may refresh accounting for a known accepted job, including a
// terminal failure whose refund was reported after normal editor polling ended.
export async function reconcileRenderStatement(
  db: PrismaClient,
  key: string,
  jobId: string,
  io: JobServices = services,
) {
  const row = await db.renderJob.findUnique({ where: { id: jobId }, select: { providerJobId: true } });
  if (!row?.providerJobId) throw new RenderError(404, "Accepted render unavailable");
  const remote = await io.check(key, row.providerJobId);
  await db.$transaction(tx => applyRenderStatement(tx, jobId, remote));
}

// Finish an accepted job after its editor closes, without initiating a paid submission.
export async function reconcileStudioOutput(
  db: PrismaClient,
  key: string,
  io: JobServices = services,
) {
  const personal = await db.renderJob.findFirst({
    where: {
      state: "RUNNING",
      providerJobId: { not: null },
      requestHash: { not: null },
      project: { archivedAt: null, deletedAt: null },
      workspace: { personalOwnerId: { not: null } },
    },
    orderBy: { updatedAt: "asc" },
    select: {
      id: true,
      projectId: true,
      workspaceId: true,
      updatedAt: true,
      workspace: { select: { personalOwnerId: true } },
    },
  });
  const [schema]=await db.$queryRaw<{installed:boolean}[]>`SELECT coalesce(has_table_privilege(current_user,to_regclass('public."GuestStudioAttempt"'),'SELECT'),false)
    AND coalesce(has_table_privilege(current_user,to_regclass('public."GuestStudioSession"'),'SELECT'),false) AS installed`;
  const [guest]=schema.installed ? await db.$queryRaw<{id:string;projectId:string;workspaceId:string;updatedAt:Date;sessionHash:string;ipHash:string}[]>`
    SELECT j.id,j."projectId",j."workspaceId",j."updatedAt",g."sessionHash",g."ipHash" FROM "RenderJob" j
    JOIN "GuestStudioAttempt" g ON g."jobId"=j.id JOIN "GuestStudioSession" s ON s."keyHash"=g."sessionHash"
    AND s."projectId"=j."projectId" AND s."workspaceId"=j."workspaceId"
    JOIN "Project" p ON p.id=j."projectId" AND p."archivedAt" IS NULL AND p."deletedAt" IS NULL
    JOIN "Workspace" w ON w.id=j."workspaceId" AND w."personalOwnerId" IS NULL
    WHERE j.state='RUNNING' AND j."requestHash" IS NOT NULL AND j."providerJobId" IS NOT NULL
    ORDER BY j."updatedAt" ASC LIMIT 1`: [];
  const nextGuest=guest && (!personal || guest.updatedAt<personal.updatedAt) ? guest:undefined;
  const candidate=nextGuest??personal;
  if(!candidate)return {checked:0,completed:0};
  const claimed = await db.renderJob.updateMany({
    where: {
      id: candidate.id,
      state: "RUNNING",
      updatedAt: candidate.updatedAt,
    },
    data: { updatedAt: new Date() },
  });
  if (!claimed.count) return { checked: 0, completed: 0 };
  // The scheduler owns the durable job scope above. Guest browser access may expire before an existing job settles.
  const result = await syncStoredJob(
    db,
    key,
    {
      workspaceId: candidate.workspaceId,
      userId: nextGuest?"":personal!.workspace.personalOwnerId!,
      ...(nextGuest?{guest:{sessionHash:nextGuest.sessionHash,ipHash:nextGuest.ipHash}}:{}),
    },
    candidate.projectId,
    candidate.id,
    io,
  );
  return { checked: 1, completed: result.state === "SUCCEEDED" ? 1 : 0 };
}

export async function syncJob(
  db: PrismaClient,
  key: string,
  actor: Actor,
  projectId: string,
  id: string,
  io: JobServices = services,
) {
  if (actor.guest) await guestScopeCheck(db,actor.guest,actor.workspaceId,projectId);
  return syncStoredJob(db,key,actor,projectId,id,io);
}
async function syncStoredJob(db:PrismaClient,key:string,actor:Actor,projectId:string,id:string,io:JobServices) {
  const row = await db.renderJob.findFirst({
    where: {
      id,
      projectId,
      workspaceId: actor.workspaceId,
      requestHash: { not: null },
      project: {
        archivedAt: null,
        deletedAt: null,
        workspace: { personalOwnerId: actor.guest ? null : actor.userId },
      },
    },
  });
  if (!row) throw new RenderError(404, "Render unavailable");
  if (
    !row.providerJobId ||
    !row.outputAssetId ||
    ["SUCCEEDED", "CANCELLED", "FAILED"].includes(row.state)
  )
    return status(row);
  const video = row.outputMedia === "video";
  const assetId = row.outputAssetId;
  const owner = {id,workspaceId:row.workspaceId,outputAssetId:assetId};
  const branded = !video && hasRenderWatermark(row.submissionSettings);
  const policy = row.submissionSettings as {outputPolicy?:string}|null;
  const galleryExport=policy?.outputPolicy===galleryWatermarkPolicy;
  const masterKey = renderMasterKey(actor.workspaceId, assetId);
  let saved = branded ? await readMasterIntent(db,owner) : null;
  const stored = saved && io.readOutput ? await storedRenderMaster(owner,saved,io.readOutput) : null;
  const repairMissing=Boolean(saved && io.readOutput && !stored);
  let master:Buffer;
  let info:{width:number|null;height:number|null};
  if (stored && saved) {
    master=stored;
    info=saved;
  } else {
    const job = await io.check(key, row.providerJobId);
    await db.$transaction(tx => applyRenderStatement(tx, id, job));
    if (job.status === "failed" || job.status === "canceled") {
      await db.renderJob.updateMany({
        where: { id, state: "RUNNING", providerJobId: row.providerJobId },
        data: { state: job.status === "failed" ? "FAILED" : "CANCELLED" },
      });
      return status(await db.renderJob.findUniqueOrThrow({ where: { id } }));
    }
    if (job.status !== "succeeded") return status(row);
    const file = await io.fetchFile(signedOutput(job, video ? "video" : "image"));
    if (!file.ok) throw new RenderError(502, "Rendered image temporarily unavailable");
    const source = await readBytes(file.body, (video ? 40 : 24) * 1024 * 1024);
    if (video) {
      if (file.headers.get("content-type")?.split(";")[0] !== "video/mp4" || !isStudioMp4(source))
        throw new RenderError(502, "Invalid video file");
      master=source;
      info={width:null,height:null};
    } else {
      ({data:master,info}=await sharp(source,{limitInputPixels:40_000_000,failOn:"error"})
        .rotate().webp({quality:90}).toBuffer({resolveWithObject:true}));
      if (branded) saved=masterMetadata(id,master,info.width!,info.height!,source);
    }
  }
  if (saved) {
    try {
      await saveRenderMaster(db,owner,saved,async()=>{
        if (!stored) await io.writeOutput(masterKey,master,"image/webp");
      },repairMissing);
    } catch(error) {
      await recordExportRetry(db,owner,"master").catch(()=>{});
      throw error;
    }
  }
  const paidExport = Boolean(!video && row.submissionSettings && typeof row.submissionSettings === "object" &&
    "outputPolicy" in row.submissionSettings && row.submissionSettings.outputPolicy === paidRenderPolicy);
  const mime = video ? "video/mp4" : "image/webp";
  const objectKey =
    "private/" + actor.workspaceId + "/" + assetId + (video ? ".mp4" : ".webp");
  try {
    const data = galleryExport && branded
      ? await brandGalleryRender(master,info.width!,info.height!,assetId,Boolean(row.sourceAssetId))
      : branded ? await brandRender(master, info.width!, info.height!,
        currentRenderWatermark(row.submissionSettings),
        requiresRenderDisclosure(row.submissionSettings) ? { assetId, transformed: Boolean(row.sourceAssetId) } : undefined,
        policy?.outputPolicy === renderWatermarkPolicy) : master;
    const markedHash = branded || paidExport ? outputHash(data) : null;
    const qr=galleryExport ? await verifiedRenderQr(data,info.width!,info.height!) : undefined;
    if (qr && !qr.verified) throw Error("Encoded render contact QR could not be verified");
    return await db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${id})::bigint)`;
        const current = await tx.renderJob.findUniqueOrThrow({ where: { id } });
        if (current.state !== "RUNNING") return status(current);
        const project = await tx.project.findFirst({
          select: { id: true },
          where: {
            id: projectId,
            workspaceId: actor.workspaceId,
            archivedAt: null,
            deletedAt: null,
            workspace: { personalOwnerId: actor.guest ? null : actor.userId },
          },
        });
        if (!project) throw new RenderError(404, "Project unavailable");
        const snapshot=current.submissionSettings as {parentAssetId?:string;referenceIds?:string[]}|null;
        const expected=new Set([current.sourceAssetId,snapshot?.parentAssetId,...(snapshot?.referenceIds??[])].filter(Boolean));
        const sourceStates=galleryExport && expected.size ? await tx.$queryRaw<{state:string;expired:boolean}[]>`
          SELECT a.state::text,COALESCE(ready."occurredAt"<=(clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days',false) AS expired
          FROM "Asset" a LEFT JOIN "AuditEvent" ready ON ready.id='studio-private-ready:'||a.id
          WHERE a."workspaceId"=${current.workspaceId} AND a.id IN (
            SELECT jsonb_array_elements_text(${JSON.stringify([...expected])}::jsonb))
          ORDER BY a.id FOR SHARE OF a` : [];
        const quarantined=galleryExport && (sourceStates.length!==expected.size ||
          sourceStates.some(source=>source.state!=="VALIDATED" || source.expired));
        await io.writeOutput(objectKey, data, mime);
        await tx.asset.create({
          data: {
            id: assetId,
            workspaceId: actor.workspaceId,
            projectId,
            ownerId: actor.guest ? null : actor.userId,
            origin: "USER",
            state: quarantined ? "QUARANTINED" : "VALIDATED",
            privateObjectKey: objectKey,
            mimeType: mime,
            byteSize: data.length,
            width: info.width,
            height: info.height,
            sha256: markedHash,
            ...(saved ? { versions: { create: [
              { version: 1, privateObjectKey: masterKey, mimeType: mime, byteSize: saved.byteSize, sha256: saved.sha256 },
              { version: 2, privateObjectKey: objectKey, mimeType: mime, byteSize: data.length, sha256: markedHash },
            ] } } : {}),
          },
        });
        const usePrivateRetention = !video && (requiresRenderDisclosure(row.submissionSettings) || paidExport);
        if (usePrivateRetention) {
          await tx.auditEvent.create({data:{id:privateReadyId(assetId),workspaceId:actor.workspaceId,
            action:"studio.result.private-ready",targetType:"asset",targetId:assetId,metadata:{policy:"30-days-v1"}}});
        }
        if (saved) {
          await tx.auditEvent.create({ data: {
            workspaceId: actor.workspaceId,
            action: "render.export.created",
            targetType: "asset",
            targetId: assetId,
            metadata: {
              jobId: id, version: 2, mimeType: mime, width: info.width, height: info.height,
              byteSize: data.length, sha256: markedHash, master:saved,
              transform:galleryExport ? galleryExportTransform : policy?.outputPolicy ?? "watermark",
              ...(qr ? {qr} : {}),
            },
          } });
        }
        return status(
          await tx.renderJob.update({
            where: { id },
            data: {
              state: "SUCCEEDED",
            },
          }),
        );
      },
      { timeout: 25000 },
    );
  } catch(error) {
    if (saved) await recordExportRetry(db,owner,"marked").catch(()=>{});
    throw error;
  }
}
