import { studioPersistenceReady } from "../src/server/studio-readiness.ts";
import { jobUsage, personalAllowance, personalWorkspace, usageHistory } from "../src/server/personal-account.ts";
import {ownedImages,setImageFavorites} from "../src/server/image-library.ts";
import {accountChanges} from "../src/lib/account-preferences.ts";
import {commitProfileImages, discardProfileImage, profileDraftId} from "../src/server/profile-media.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { parseRender, RenderError } from "../src/server/mnml.ts";
import { resultExpiry, privateReadyId, expirePrivateResult, expireUnfinishedRender } from "../src/server/private-result-expiry.ts";
import { correctedRenderKey, galleryWatermarkPolicy, legacyRenderMasterKey, renderMasterIntentId, renderMasterKey, renderMasterReadyId } from "../src/lib/render-output-policy.ts";
import { correctRetainedGalleryExport, currentMarkedExport, outputHash } from "../src/server/render-version-storage.ts";
import { checkStudioExposure, readStudioExposure } from "../src/server/studio-daily-cost.ts";
import { reserveTestRender } from "../src/server/test-render-budget.ts";
import { existingRenderFunding, guestBudgetId, noncommercialBudgetId, noncommercialSupplyReady, renderFunding } from "../src/server/retail-render-budget.ts";
import { checkStudioBatches } from "./studio-batch-fixture.mjs";
import { checkStudioSources } from "./studio-source-fixture.mjs";
import { checkStudioMailbox } from "./studio-mailbox-fixture.mjs";
import { checkGuestStudio } from "./guest-studio-fixture.mjs";
import { productionPool, productionStore } from "../src/server/production-target.ts";
import {
  startJob,
  syncJob,
  projectJobs,
  reconcileStudioOutput,
  reconcileRenderStatement,
} from "../src/server/studio-jobs.ts";
import { isStudioMp4 } from "../src/server/studio-video.ts";
import { authorizeAsset, createPrivateMedia } from "../src/server/media.ts";
import { createPrismaMediaRepository } from "../src/server/prisma-media-repository.ts";
import { projectService } from "../src/server/projects.ts";
import { prismaProjectStore } from "../src/server/prisma-project-store.ts";

const require = createRequire(import.meta.url);
const dev = createRequire(
  createRequire(require.resolve("prisma/package.json")).resolve("@prisma/dev"),
);
const { PGlite } = dev("@electric-sql/pglite"),
  { PGLiteSocketServer } = dev("@electric-sql/pglite-socket");

test("disposable PostgreSQL verifies owned inputs, replay and private result persistence", async () => {
  const memory = await PGlite.create(),
    socket = new PGLiteSocketServer({ db: memory, host: "127.0.0.1", port: 0 });
  let db;
  try {
    for (const dir of [
      "20261121_phase02c_initial",
      "20261121_phase02d_auth_projects",
    ]) {
      await memory.exec(
        await readFile(
          new URL(
            "../prisma/migrations/" + dir + "/migration.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
    }
    await socket.start();
    db = new PrismaClient({
      adapter: new PrismaPg({
        host: "127.0.0.1",
        database: "postgres",
        user: "postgres",
        max: 1,
        ssl: false,
        port: Number(socket.getServerConn().split(":").at(-1)),
      }),
    });
    // Connect before probing schema: readiness intentionally fails closed on
    // errors, so a denied socket must not masquerade as a missing migration.
    try {
      const [identity] = await db.$queryRaw`SELECT current_database()::text AS database, current_schema()::text AS schema`;
      assert.deepEqual(identity, { database: "postgres", schema: "public" });
    } catch (error) {
      throw new Error(`Isolated fixture connection failed (${error?.code ?? "unknown"})`, { cause: error });
    }
    const osloDays=await db.$queryRaw`
      SELECT day::text,
        extract(epoch FROM (((day+1)::timestamp AT TIME ZONE 'Europe/Oslo')
          -(day::timestamp AT TIME ZONE 'Europe/Oslo')))::int/3600 AS hours
      FROM (VALUES ('2026-03-29'::date),('2026-10-25'::date),('2026-12-03'::date)) days(day) ORDER BY day`;
    assert.deepEqual(osloDays,[{day:"2026-03-29",hours:23},{day:"2026-10-25",hours:25},{day:"2026-12-03",hours:24}]);
    await checkStudioMailbox(db);
    assert.equal(
      await studioPersistenceReady(db),
      false,
      "unapplied render migration",
    );
    await memory.exec(
      await readFile(
        new URL(
          "../prisma/migrations/20261122_studio_mnml/migration.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    assert.equal(await studioPersistenceReady(db), false, "snapshot migration is required");
    await memory.exec(await readFile(new URL("../prisma/migrations/20261127_maya_submission_settings/migration.sql", import.meta.url), "utf8"));
    await memory.exec(await readFile(new URL("../prisma/migrations/20261128_controlled_render_campaign/migration.sql", import.meta.url), "utf8"));
    for (const file of ["20261129_live_billing_usage", "20261129_retail_supplier_budget"]) {
      await memory.exec(await readFile(new URL("../prisma/migrations/"+file+"/migration.sql",import.meta.url),"utf8"));
    }
    await memory.exec(await readFile(new URL("../prisma/migrations/20261129_workspace_preferences/migration.sql", import.meta.url), "utf8"));
    await memory.exec(await readFile(new URL("../prisma/migrations/20261130_owned_image_favorites/migration.sql", import.meta.url), "utf8"));
    assert.equal(
      await studioPersistenceReady(db),
      true,
      "complete schema with permitted writes",
    );
    await memory.exec(
      "CREATE ROLE render_reader; GRANT SELECT ON ALL TABLES IN SCHEMA public TO render_reader",
    );
    await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe("SET LOCAL ROLE render_reader");
      assert.equal(
        await studioPersistenceReady(tx),
        false,
        "SELECT alone cannot submit a paid job",
      );
    });
    for (const id of ["a", "b"]) {
      await db.user.create({ data: { id, email: id + "@example.invalid" } });
      await db.workspace.create({
        data: { id: "w" + id, name: "Workspace", personalOwnerId: id },
      });
      await db.project.create({
        data: { id: "p" + id, workspaceId: "w" + id, name: "Studio test" },
      });
      await db.asset.create({
        data: {
          id: "asset" + id,
          workspaceId: "w" + id,
          projectId: "p" + id,
          ownerId: id,
          state: "VALIDATED",
          mimeType: "image/png",
          byteSize: 64,
          privateObjectKey: "fixture-" + id,
        },
      });
    }
    await db.testRenderCampaign.create({ data: { id: "campaign", model: "v4.5-fast", active: true, startsAt: new Date(Date.now() - 10000), expiresAt: new Date(Date.now() + 60000), maxAttempts: 6, maxMicrousd: 594000, perAttemptMicrousd: 99000 } });
    await db.testRenderTester.create({ data: { campaignId: "campaign", userId: "a", maxAttempts: 6, maxMicrousd: 594000 } });
    // 101 older unresolved holds and today's final 1,000 microdollars total exactly USD 10.
    // Roll back all synthetic liabilities before exercising the existing funded journeys.
    await assert.rejects(db.$transaction(async tx => {
      await tx.$executeRaw`INSERT INTO "TestRenderAttempt"
        (id,"campaignId","userId","requestHash","reservedMicrousd",state,"createdAt")
        SELECT 'old-'||n,'campaign','a','fixture',99000,'UNCERTAIN',now()-interval '48 hours' FROM generate_series(1,101) n`;
      await tx.$executeRaw`INSERT INTO "RetailSupplierBudget"(id,"startsAt","endsAt","maxAttempts","maxMicrousd","maxUnitMicrousd")
        VALUES('cost-test',now(),now()+interval '1 day',1,1000,1000)`;
      await tx.renderJob.create({data:{id:"cost-job",workspaceId:"wa",projectId:"pa",toolId:"fixture"}});
      await tx.retailSupplierAttempt.create({data:{jobId:"cost-job",budgetId:"cost-test",reservedMicrousd:1000}});
      const snapshot=await readStudioExposure(tx);
      assert.equal(snapshot.earlier,9999000n);
      assert.equal(snapshot.held,10000000n);
      assert.equal(snapshot.exposure,snapshot.held+snapshot.settled);
      await checkStudioExposure(tx,"cost-job");
      await assert.rejects(checkStudioExposure(tx,"old-1"),/Oslo-day/);
      await tx.testRenderAttempt.create({data:{id:"extra",campaignId:"campaign",userId:"b",requestHash:"extra",reservedMicrousd:1}});
      await assert.rejects(checkStudioExposure(tx),/capacity/);
      await tx.renderJob.update({where:{id:"cost-job"},data:{chargedUsd:"0.001001"}});
      await assert.rejects(checkStudioExposure(tx),/exceeded/);
      throw Error("rollback shared cost fixture");
    }),/rollback shared cost fixture/);
    const reservation = { campaignId: "campaign", userId: "a", id: "test-attempt-0", requestHash: "brief-a", endpoint: "renders", model: "v4.5-fast", count: 1, quoteMicrousd: 99000 };
    await assert.rejects(db.$transaction((tx) => reserveTestRender(tx, { ...reservation, quoteMicrousd: 99001 })), /approved/);
    await assert.rejects(db.$transaction((tx) => reserveTestRender(tx, { ...reservation, model: "v4.6-ultra" })), /approved/);
    await assert.rejects(db.$transaction(async (tx) => { await reserveTestRender(tx, { ...reservation, id: "rollback" }); throw Error("synthetic failure"); }), /synthetic failure/);
    assert.equal(await db.testRenderAttempt.count(), 0, "failed transaction rolls back its reservation");
    await db.$transaction((tx) => reserveTestRender(tx, reservation));
    await db.$transaction((tx) => reserveTestRender(tx, reservation));
    await db.testRenderAttempt.update({ where: { id: reservation.id }, data: { state: "REFUNDED", settledMicrousd: 0 } });
    await assert.rejects(db.$transaction((tx) => reserveTestRender(tx, { ...reservation, requestHash: "different" })), /conflicts/);
    await assert.rejects(db.$transaction((tx) => reserveTestRender(tx, { ...reservation, id: "other-user", userId: "b" })), /unavailable/);
    for (let i = 1; i < 6; i++) await db.$transaction((tx) => reserveTestRender(tx, { ...reservation, id: `test-attempt-${i}` }));
    await assert.rejects(db.$transaction((tx) => reserveTestRender(tx, { ...reservation, id: "seventh" })), /exhausted/);
    await db.testRenderCampaign.update({ where: { id: "campaign" }, data: { active: false } });
    await assert.rejects(db.$transaction((tx) => reserveTestRender(tx, { ...reservation, id: "killed" })), /unavailable/);
    await db.testRenderCampaign.create({ data: { id: "job-campaign", model: "v4.5-fast", active: true, startsAt: new Date(Date.now() - 10000), expiresAt: new Date(Date.now() + 60000), maxAttempts: 6, maxMicrousd: 594000, perAttemptMicrousd: 99000 } });
    await db.testRenderTester.create({ data: { campaignId: "job-campaign", userId: "a", maxAttempts: 6, maxMicrousd: 594000 } });
    const rollbackId = randomUUID();
    await assert.rejects(db.$transaction(async (tx) => {
      await reserveTestRender(tx, { ...reservation, campaignId: "job-campaign", id: rollbackId });
      await tx.renderJob.create({ data: { id: rollbackId, workspaceId: "missing", projectId: "missing", toolId: "room-reimagination" } });
    }));
    assert.equal(await db.testRenderAttempt.findUnique({ where: { id: rollbackId } }), null, "a failed job insert rolls back its reservation");
    // Exercise the actual project service and Prisma store with synthetic users.
    for (const id of ["project-owner", "project-other"]) {
      await db.user.create({ data: { id, email: `${id}@example.invalid`, emailVerified: true } });
    }
    const projects = projectService(prismaProjectStore(db));
    const space = await projects.createWorkspace("project-owner", "Synthetic home");
    assert.deepEqual(await projects.createWorkspace("project-owner", "Synthetic home"), space);
    await projects.createWorkspace("project-other", "Other home");
    const projectKey = randomUUID();
    const createdProject = await projects.create("project-owner", "Synthetic room", null, projectKey);
    assert.deepEqual(await projects.create("project-owner", "Synthetic room", null, projectKey), createdProject);
    assert.equal((await projects.list("project-owner")).length, 1);
    assert.deepEqual(await projects.list("project-other"), []);
    await assert.rejects(projects.get("project-other", createdProject.id), /Project not found/);
    await assert.rejects(projects.update("project-other", createdProject.id, { name: "Unauthorized" }), /Project not found/);
    const input = {
      id: randomUUID(),
      toolId: "room-reimagination",
      consent: true,
      engine: "v4.5-fast",
      sourceAssetId: "asseta",
      referenceIds: [],
      projectId: "pa",
      prompt: "Pale oak",
      values: {},
    };
    const actor = { workspaceId: "wa", userId: "a", memberSession:"member-session-scope" },
      other = { workspaceId: "wb", userId: "b" },
      config = { key: "fixture", campaignId: "job-campaign", quoteMicrousd: 99000 };
    const photo = await sharp({
      create: { width: 32, height: 24, channels: 3, background: "#013c55" },
    })
      .png()
      .toBuffer();
    const writes = [];
    let submissions = 0;
    const storedHashes = new Map();
    const storedBytes = new Map();
    const io = {
      async readSource(key) {
        assert.equal(key, "fixture-a");
        return "data:image/png;base64," + photo.toString("base64");
      },
      async submit(_key, brief) {
        assert.equal(brief.id, input.id);
        submissions++;
        return { id: "12", status: "queued", charged_usd: 0.099 };
      },
      async check() {
        return {
          id: "12",
          status: "succeeded",
          charged_usd: 0.099,
          refunded_usd: 0,
          outputs: [
            {
              url: "https://api.mnml.ai/v2/files/12?exp=1&sig=fixture",
              media: "image",
            },
          ],
        };
      },
      async fetchFile() {
        return new Response(photo, {
          headers: { "Content-Type": "image/png" },
        });
      },
      async readOutput(key) {
        const bytes=storedBytes.get(key);
        return bytes ? new Response(bytes).body : null;
      },
      async writeOutput(key, bytes) {
        storedBytes.set(key,bytes);
        storedHashes.set(key, createHash("sha256").update(bytes).digest("hex"));
        writes.push(key);
        assert.equal((await sharp(bytes).metadata()).format, "webp");
      },
    };
    await db.asset.update({
      where: { id: "asseta" },
      data: { byteSize: 15_000_001 },
    });
    await assert.rejects(
      startJob(db, config, actor, parseRender(input), io),
      /15 MB/,
    );
    assert.equal(
      await db.renderJob.count(),
      0,
      "oversized image creates no job",
    );
    assert.equal(submissions, 0, "oversized image is never sent to MNML");
    await db.asset.update({ where: { id: "asseta" }, data: { byteSize: 64 } });
    await assert.rejects(
      startJob(
        db,
        config,
        actor,
        parseRender({ ...input, sourceAssetId: "assetb" }),
        io,
      ),
      /unavailable/,
    );
    await assert.rejects(
      startJob(
        db,
        config,
        other,
        parseRender(input),
        io,
      ),
      /unavailable/,
    );
    assert.equal((await startJob(db, config, actor, parseRender(input), io)).state, "RUNNING");
    assert.equal(await db.renderJob.count(), 1);
    assert.equal((await db.testRenderAttempt.findUniqueOrThrow({ where: { id: input.id } })).requestHash, parseRender(input).hash, "job and reservation share the durable submission key and payload hash");
    assert.equal((await db.testRenderAttempt.findUniqueOrThrow({ where: { id: input.id } })).settledMicrousd, 99000, "reported charge is recorded in integer microdollars");
    const savedSnapshot = (await db.renderJob.findUniqueOrThrow({ where: { id: input.id } })).submissionSettings;
    assert.deepEqual(savedSnapshot, parseRender(input).snapshot, "job saves the exact validated snapshot before provider acceptance");
    assert.equal(
      (
        await startJob(
          db,
          config,
          actor,
          parseRender(input),
          io,
        )
      ).id,
      input.id,
    );
    assert.equal(
      (await startJob(db, config, actor, parseRender(input), io)).state,
      "RUNNING",
    );
    assert.equal(submissions, 1);
    assert.deepEqual((await projectJobs(db, actor, "pa", "room-reimagination"))[0].submissionSettings, savedSnapshot, "owned history reopens the immutable snapshot");
    await assert.rejects(
      startJob(
        db,
        config,
        actor,
        parseRender({ ...input, prompt: "Changed" }),
        io,
      ),
      /conflicts/,
    );

    assert.deepEqual(
      await projectJobs(db, other, "pb", "room-reimagination"),
      [],
    );
    const wrongUser = { workspaceId: "wa", userId: "b" };
    assert.deepEqual(
      await projectJobs(db, wrongUser, "pa", "room-reimagination"),
      [],
    );
    assert.deepEqual(await projectJobs(db, wrongUser, "pa"), []);
    assert.deepEqual(await projectJobs(db, actor, "pa"), []);
    assert.equal(
      (await projectJobs(db, actor, "pa", "room-reimagination"))[0].state,
      "RUNNING",
    );
    // Recovery reads a specific owned job without depending on the 12-item
    // recent-history window, and never calls the provider.
    const newerIds = Array.from({ length: 13 }, () => randomUUID());
    await db.renderJob.createMany({ data: newerIds.map((id, index) => ({
      id, workspaceId: "wa", projectId: "pa", toolId: "room-reimagination",
      requestHash: `newer-recovery-fixture-${index}`, state: "FAILED",
      createdAt: new Date(Date.now() + 60_000 + index),
    })) });
    assert.equal((await projectJobs(db, actor, "pa", "room-reimagination")).some((row) => row.id === input.id), false);
    assert.equal((await projectJobs(db, actor, "pa", "room-reimagination", input.id))[0].id, input.id);
    assert.deepEqual(await projectJobs(db, wrongUser, "pa", "room-reimagination", input.id), []);
    assert.deepEqual(await projectJobs(db, actor, "pa", "garden-design", input.id), []);
    assert.deepEqual(await projectJobs(db, other, "pb", "room-reimagination", input.id), []);
    assert.equal(submissions, 1, "targeted recovery read must not submit a provider job");
    await db.renderJob.deleteMany({ where: { id: { in: newerIds } } });
    // Inject at the application database boundary; this is not a network outage.
    const unavailableDb = { renderJob: { async findMany() { throw new Error("synthetic database connection failure"); } } };
    await assert.rejects(projectJobs(unavailableDb, actor, "pa", "room-reimagination"), /synthetic database connection failure/);
    assert.equal((await projectJobs(db, actor, "pa", "room-reimagination"))[0].id, input.id);
    assert.equal(submissions, 1, "history retry must not submit a provider job");
    await assert.rejects(
      syncJob(db, "fixture", wrongUser, "pa", input.id, io),
      /unavailable/,
    );
    await assert.rejects(
      syncJob(db, "fixture", other, "pb", input.id, io),
      /unavailable/,
    );
    const expiredOutput = { ...io, async fetchFile() { return new Response(null, { status: 403 }); } };
    await assert.rejects(syncJob(db, "fixture", actor, "pa", input.id, expiredOutput), /temporarily unavailable/);
    assert.equal((await db.renderJob.findUniqueOrThrow({ where: { id: input.id } })).state, "RUNNING");
    assert.equal(await db.asset.count({ where: { id: (await db.renderJob.findUniqueOrThrow({ where: { id: input.id } })).outputAssetId } }), 0);
    const outputId = (await db.renderJob.findUniqueOrThrow({where:{id:input.id}})).outputAssetId;
    const masterKey = renderMasterKey("wa",outputId);
    const failingStorage = { ...io, async writeOutput() { throw new Error("synthetic storage interruption"); } };
    await assert.rejects(syncJob(db, "fixture", actor, "pa", input.id, failingStorage), /storage interruption/);
    assert.equal(await db.auditEvent.count({where:{id:renderMasterIntentId(outputId)}}),1);
    assert.equal(await db.auditEvent.count({where:{id:renderMasterReadyId(outputId)}}),0);
    assert.equal((await db.renderJob.findUniqueOrThrow({ where: { id: input.id } })).state, "RUNNING");
    const partialStorage = { ...io, async writeOutput(key,bytes) {
      assert.equal(key,masterKey);
      await io.writeOutput(key,bytes);
      throw new Error("synthetic interruption after writing the object");
    } };
    await assert.rejects(syncJob(db, "fixture", actor, "pa", input.id, partialStorage), /after writing/);
    assert.equal(await db.asset.count({where:{id:outputId}}),0);
    assert.equal(await db.auditEvent.count({where:{id:renderMasterReadyId(outputId)}}),0);
    const recoveryIo = { ...io,
      async check(){assert.fail("Retained master must not require another provider status request");},
      async fetchFile(){assert.fail("Retained master must not require another provider media request");},
    };
    // The verified master can recover both a transient export failure and a lost database attachment.
    let writtenBeforeDbFailure;
    const dbFailureIo = { ...recoveryIo, async writeOutput(key) { writtenBeforeDbFailure = key; } };
    const failingDatabase = { auditEvent:db.auditEvent,renderJob:db.renderJob,async $transaction(callback, options) {
      return db.$transaction(tx => callback(new Proxy(tx, { get(target, key) {
        if (key === "asset") return new Proxy(target.asset, { get(asset, operation) {
          if (operation === "create") return async () => { throw new Error("synthetic database attachment failure"); };
          return Reflect.get(asset, operation, asset);
        } });
        return Reflect.get(target, key, target);
      }})), options);
    } };
    await assert.rejects(syncJob(failingDatabase, "fixture", actor, "pa", input.id, dbFailureIo), /database attachment failure/);
    assert.equal(writtenBeforeDbFailure, "private/wa/" + outputId + ".webp");
    assert.equal((await db.renderJob.findUniqueOrThrow({ where: { id: input.id } })).state, "RUNNING");
    assert.equal(await db.asset.count({where:{id:outputId}}),0);
    assert.equal(await db.auditEvent.count({where:{id:renderMasterReadyId(outputId)}}),1);
    assert.equal(submissions,1, "storage failure cannot trigger another submission");
    const done = await syncJob(db, "fixture", actor, "pa", input.id, recoveryIo);
    assert.equal(submissions, 1, "saving retry must reuse the provider job");
    assert.equal(done.state, "SUCCEEDED");
    const savedGeometry = (await projectJobs(db, actor, "pa")).find(row => row.id === input.id);
    assert.deepEqual(savedGeometry.outputSize, { width: 32, height: 24 }, "gallery receives its owned output dimensions before download");
    assert.equal(savedGeometry.outputMimeType, "image/webp", "details uses the stored output rather than the input's PNG format");
    const imported = await db.renderJob.create({data:{workspaceId:"wa",projectId:"pa",toolId:input.toolId,
      sourceAssetId:"asseta",outputAssetId:done.outputAssetId,state:"SUCCEEDED"}});
    assert.equal((await projectJobs(db, actor, "pa", undefined, imported.id))[0].outputAssetId,done.outputAssetId,
      "a read-only library link supports an older completed job without a submission hash");
    assert.deepEqual(await projectJobs(db, other, "pb", undefined, imported.id),[]);
    assert.deepEqual(await projectJobs(db, wrongUser, "pa", undefined, imported.id),[]);
    await db.renderJob.delete({where:{id:imported.id}});
    assert.ok(
      (await projectJobs(db, actor, "pa")).some(
        (row) => row.id === input.id && row.toolId === "room-reimagination",
      ),
    );
    assert.equal(
      (await syncJob(db, "fixture", actor, "pa", input.id, io)).outputAssetId,
      done.outputAssetId,
    );
    assert.equal(writes.length, 2, "one private master and one branded delivery, with no writes on reopening");
    assert.equal(writes[0], masterKey);
    assert.equal(writes[1], `private/wa/${done.outputAssetId}.webp`);
    const exports = await db.auditEvent.findMany({ where: { action: "render.export.created", targetId: done.outputAssetId } });
    assert.equal(exports.length, 1, "reopening creates no second export record");
    assert.equal(exports[0].metadata.sha256, storedHashes.get(writes[1]));
    assert.notEqual(exports[0].metadata.sha256, storedHashes.get(writes[0]));
    const versions = await db.assetVersion.findMany({where:{assetId:done.outputAssetId},orderBy:{version:"asc"}});
    assert.deepEqual(versions.map(v=>v.privateObjectKey), writes);
    assert.deepEqual(versions.map(v=>v.sha256),writes.map(key=>storedHashes.get(key)));
    assert.equal(exports[0].metadata.master.providerSha256, outputHash(photo));
    assert.equal(exports[0].metadata.master.sha256,storedHashes.get(masterKey));
    assert.equal(await createPrismaMediaRepository(db).findAsset(versions[0].id), null, "master version has no downloadable asset identity");
    const stored = await db.asset.findUniqueOrThrow({
      where: { id: done.outputAssetId },
    });
    assert.equal(stored.sha256, storedHashes.get(writes[1]));
    assert.equal(stored.ownerId, "a");
    assert.equal(stored.projectId, "pa");
    assert.equal(stored.width, 32);
    assert.equal(stored.state, "VALIDATED");
    assert.equal(await db.asset.count({ where: { id: done.outputAssetId } }), 1, "completion retries produce one asset");
    await db.asset.update({ where: { id: "asseta" }, data: { state: "DELETED" } });
    const deletedSource = await createPrismaMediaRepository(db).findAsset("asseta");
    assert.ok(deletedSource);
    assert.equal(authorizeAsset(actor, deletedSource), false, "deleted source cannot be downloaded");
    assert.equal((await projectJobs(db, actor, "pa"))[0].sourceAssetId, "asseta", "history retains the original source identity");
    await db.asset.update({ where: { id: "asseta" }, data: { state: "VALIDATED" } });
    const raceBrief = parseRender({ ...input, id: randomUUID(), prompt: "Separate race fixture" });
    const raceIo = { ...io, async submit() { return { id: "race-provider", status: "queued" }; } };
    await startJob(db, config, actor, raceBrief, raceIo);
    const lateSuccess = {
      ...raceIo,
      async check() {
        await db.renderJob.update({ where: { id: raceBrief.id }, data: { state: "CANCELLED" } });
        return { id: "race-provider", status: "succeeded", outputs: [{ url: "https://api.mnml.ai/v2/files/race-provider?exp=1&sig=fixture", media: "image" }] };
      },
    };
    const beforeRaceWrites = writes.length;
    assert.equal((await syncJob(db, "fixture", actor, "pa", raceBrief.id, lateSuccess)).state, "CANCELLED");
    assert.equal(writes.length, beforeRaceWrites, "a late success cannot overwrite a terminal job");
    const failedBrief = parseRender({ ...input, id: randomUUID(), prompt: "Late failure fixture" });
    const failedIo = { ...io, async submit() { return { id: "race-provider-2", status: "queued" }; } };
    await startJob(db, config, actor, failedBrief, failedIo);
    const lateFailure = { ...failedIo, async check() {
      await db.renderJob.update({ where: { id: failedBrief.id }, data: { state: "CANCELLED" } });
      return { id: "race-provider-2", status: "failed" };
    } };
    assert.equal((await syncJob(db, "fixture", actor, "pa", failedBrief.id, lateFailure)).state, "CANCELLED");
    // Provider-reported cancellation is terminal; subsequent reads must not
    // query the provider or attach a result. There is no user cancel API.
    const cancelledBrief = parseRender({ ...input, id: randomUUID(), prompt: "Provider cancellation fixture" });
    const cancellationIo = { ...io, async submit() { return { id: "cancel-provider", status: "queued", charged_usd: 0.09900001 }; },
      async check() { return { id: "cancel-provider", status: "canceled" }; } };
    await startJob(db, config, actor, cancelledBrief, cancellationIo);
    assert.equal((await db.renderJob.findUniqueOrThrow({where:{id:cancelledBrief.id}})).providerJobId, "cancel-provider");
    assert.equal((await db.testRenderAttempt.findUniqueOrThrow({where:{id:cancelledBrief.id}})).state, "UNCERTAIN", "sub-microdollar price cannot be rounded down to the approved cap");
    assert.equal((await syncJob(db, "fixture", actor, "pa", cancelledBrief.id, cancellationIo)).state, "CANCELLED");
    const noRepoll = { ...cancellationIo, async check() { throw new Error("terminal job was polled again"); } };
    assert.equal((await syncJob(db, "fixture", actor, "pa", cancelledBrief.id, noRepoll)).state, "CANCELLED");
    assert.equal(writes.length, beforeRaceWrites, "cancellation does not attach output");
    // A provider-reported failure is terminal and must not fetch or attach an output.
    const providerFailure = parseRender({ ...input, id: randomUUID(), prompt: "Provider failure fixture" });
    let failedSubmissions = 0, failedChecks = 0;
    const providerFailureIo = { ...io,
      async submit() { failedSubmissions++; return { id: "failed-provider", status: "queued" }; },
      async check() { failedChecks++; return { id: "failed-provider", status: "failed", charged_usd: 0.099 }; },
      async fetchFile() { throw new Error("failed job fetched output"); },
      async writeOutput() { throw new Error("failed job stored output"); },
    };
    await startJob(db, config, actor, providerFailure, providerFailureIo);
    const failedResult = await syncJob(db, "fixture", actor, "pa", providerFailure.id, providerFailureIo);
    assert.equal(failedResult.state, "FAILED");
    assert.equal((await syncJob(db, "fixture", actor, "pa", providerFailure.id, providerFailureIo)).state, "FAILED");
    assert.equal((await startJob(db, config, actor, providerFailure, providerFailureIo)).state, "FAILED");
    assert.equal(failedChecks, 1, "terminal failure is not polled again");
    assert.equal(failedSubmissions, 1, "terminal failure is not resubmitted");
    for (const [statement, expectedNet] of [
      [{refunded_usd:0.025}, 74000],
      [{refunded_usd:0.099}, 0],
      [{refunded_usd:0.099}, 0],
      [{charged_usd:0.099, refunded_usd:0}, 0],
    ]) {
      await reconcileRenderStatement(db, "fixture", providerFailure.id, {
        ...providerFailureIo,
        async check() { return {id:"failed-provider", status:"failed", ...statement}; },
      });
      const attempt = await db.testRenderAttempt.findUniqueOrThrow({where:{id:providerFailure.id}});
      assert.equal(attempt.state, "REFUNDED");
      assert.equal(attempt.settledMicrousd, expectedNet);
      assert.equal(attempt.reservedMicrousd, 99000);
    }
    assert.equal((await db.renderJob.findUniqueOrThrow({where:{id:providerFailure.id}})).state, "FAILED");
    assert.equal(failedSubmissions, 1, "settlement only reads the accepted provider job");
    assert.equal(await db.asset.count({ where: { id: (await db.renderJob.findUniqueOrThrow({ where: { id: providerFailure.id } })).outputAssetId } }), 0);

    // An ambiguous timeout retains the reservation and cannot be dispatched again.
    const timeoutBrief = parseRender({ ...input, id: randomUUID(), prompt: "Submission timeout fixture" });
    const timeoutPayloads = [];
    const timeoutIo = { ...io, async submit(_key, brief, source, references) {
      timeoutPayloads.push(JSON.stringify({ brief, source, references }));
      if (timeoutPayloads.length === 1) throw new DOMException("Synthetic timeout", "TimeoutError");
      return { id: "timeout-provider", status: "queued" };
    } };
    await assert.rejects(startJob(db, config, actor, timeoutBrief, timeoutIo), { name: "TimeoutError" });
    const timedOut = await db.renderJob.findUniqueOrThrow({ where: { id: timeoutBrief.id } });
    assert.equal(timedOut.state, "QUEUED");
    assert.equal(timedOut.providerJobId, null);
    assert.equal(timeoutPayloads.length, 1, "timeout is not automatically resubmitted");
    await assert.rejects(startJob(db, config, actor, timeoutBrief, timeoutIo), /reconciliation/);
    assert.equal(timeoutPayloads.length, 1, "uncertain submission is never automatically retried");
    assert.equal((await db.testRenderAttempt.findUniqueOrThrow({where:{id:timeoutBrief.id}})).state, "UNCERTAIN");
    assert.equal((await db.testRenderAttempt.findUniqueOrThrow({where:{id:timeoutBrief.id}})).reservedMicrousd, 99000, "uncertain charge retains full allowance");
    await db.testRenderCampaign.create({ data: { id: "rejection-campaign", model: "v4.5-fast", active: true, startsAt: new Date(Date.now() - 10000), expiresAt: new Date(Date.now() + 60000), maxAttempts: 1, maxMicrousd: 99000, perAttemptMicrousd: 99000 } });
    await db.testRenderTester.create({ data: { campaignId: "rejection-campaign", userId: "a", maxAttempts: 1, maxMicrousd: 99000 } });
    const rejection = parseRender({ ...input, id: randomUUID(), prompt: "Confirmed rejection fixture" });
    const rejectIo = { ...io, async submit() { throw new RenderError(400, "Rejected", true); } };
    await assert.rejects(startJob(db, { ...config, campaignId: "rejection-campaign" }, actor, rejection, rejectIo), /Rejected/);
    const rejectedAttempt = await db.testRenderAttempt.findUniqueOrThrow({where:{id:rejection.id}});
    assert.equal(rejectedAttempt.state, "SETTLED");
    assert.equal(rejectedAttempt.settledMicrousd, 0);
    assert.equal(rejectedAttempt.reservedMicrousd, 99000, "rejection does not replenish attempts");
    for (const stop of ["disabled", "expired", "tester-revoked"]) {
      const campaignId = "claim-" + stop;
      await db.testRenderCampaign.create({ data: {
        id: campaignId, model: "v4.5-fast", active: true,
        startsAt: new Date(Date.now() - 60000), expiresAt: new Date(Date.now() + 60000),
        maxAttempts: 1, maxMicrousd: 99000, perAttemptMicrousd: 99000,
      } });
      await db.testRenderTester.create({data:{campaignId,userId:actor.userId,maxAttempts:1,maxMicrousd:99000}});
      const brief = parseRender({ ...input, id: randomUUID(), prompt: "Closed during source read " + stop });
      let posts = 0;
      await assert.rejects(startJob(db, {...config, campaignId}, actor, brief, {
        ...io,
        async readSource(...args) {
          if (stop === "tester-revoked") {
            await db.testRenderTester.delete({where:{campaignId_userId:{campaignId,userId:actor.userId}}});
          } else {
            const data = stop === "disabled" ? {active:false} : {expiresAt:new Date(Date.now()-1000)};
            await db.testRenderCampaign.update({where:{id:campaignId}, data});
          }
          return io.readSource(...args);
        },
        async submit() { posts++; throw Error("Unexpected paid dispatch"); },
      }), /reconciliation/);
      assert.equal(posts, 0);
      assert.equal((await db.testRenderAttempt.findUniqueOrThrow({where:{id:brief.id}})).state, "RESERVED");
    }
    await assert.rejects(startJob(db, { ...config, campaignId: "rejection-campaign" }, actor, parseRender({ ...input, id: randomUUID(), prompt: "Another rejection" }), rejectIo), /exhausted/);
    // Structural fixture for trusted provider file intake. Actual codec playback requires a live job.
    function box(type, bytes) {
      const header = Buffer.alloc(8);
      header.writeUInt32BE(bytes.length + 8);
      header.write(type, 4);
      return Buffer.concat([header, bytes]);
    }
    function clip(track) {
      return Buffer.concat([
        box("ftyp", Buffer.from("isom0000")),
        box(
          "moov",
          box(
            "trak",
            box(
              "mdia",
              box("hdlr", Buffer.concat([Buffer.alloc(8), Buffer.from(track)])),
            ),
          ),
        ),
        box("mdat", Buffer.from([1])),
      ]);
    }
    assert.equal(isStudioMp4(clip("soun")), false);
    const mp4 = clip("vide");
    assert.equal(isStudioMp4(mp4.subarray(0, -1)), false);
    // Exercise the lower-level video ingestion contract without enabling the
    // currently unavailable public video workflow.
    const video = { ...parseRender(input), id: randomUUID(), endpoint: "videos" };

    let mime = "text/html",
      storedKey;
    const videoIo = {
      ...io,
      async submit() {
        return { id: "13", status: "queued" };
      },
      async check() {
        return {
          id: "13",
          status: "succeeded",
          outputs: [
            {
              url: "https://api.mnml.ai/v2/files/13?exp=2&sig=f",
              media: "video",
            },
          ],
        };
      },
      async fetchFile() {
        return new Response(mp4, { headers: { "Content-Type": mime } });
      },
      async writeOutput(key, bytes, format) {
        storedKey = key;
        assert.equal(format, "video/mp4");
        assert.deepEqual(bytes, mp4);
      },
    };
    await assert.rejects(startJob(db, config, actor, video, videoIo), /approved/);
    // A legacy accepted job can still be read and reconciled without making
    // another provider submission, even though new video is not authorized.
    await db.renderJob.create({ data: { id: video.id, workspaceId: "wa", projectId: "pa", toolId: input.toolId, sourceAssetId: "asseta", outputAssetId: randomUUID(), outputMedia: "video", requestHash: video.hash, providerJobId: "13", state: "RUNNING" } });

    await assert.rejects(
      syncJob(db, "fixture", actor, "pa", video.id, videoIo),
      /Invalid video file/,
    );
    assert.equal(storedKey, undefined);
    mime = "video/mp4";
    assert.deepEqual(await reconcileStudioOutput(db, "fixture", videoIo), {
      checked: 1,
      completed: 1,
    });
    assert.deepEqual(await reconcileStudioOutput(db, "fixture", videoIo), {
      checked: 0,
      completed: 0,
    });
    const videoDone = await syncJob(
      db,
      "fixture",
      actor,
      "pa",
      video.id,
      videoIo,
    );
    assert.equal(videoDone.state, "SUCCEEDED");
    assert.equal(storedKey, "private/wa/" + videoDone.outputAssetId + ".mp4");
    const privateMedia = createPrivateMedia(createPrismaMediaRepository(db), {
      async signGet(key) {
        assert.equal(key, storedKey);
        return "fixture-private";
      },
      async remove(key) {
        assert.equal(key, storedKey);
      },
    });
    await assert.rejects(
      privateMedia.authorizeDownload(other, videoDone.outputAssetId),
      /access denied/,
    );
    await assert.rejects(
      privateMedia.deleteOwned(other, videoDone.outputAssetId),
      /access denied/,
    );
    assert.equal(
      await privateMedia.authorizeDownload(actor, videoDone.outputAssetId),
      "fixture-private",
    );
    await privateMedia.deleteOwned(actor, videoDone.outputAssetId);
    await assert.rejects(
      privateMedia.authorizeDownload(actor, videoDone.outputAssetId),
      /access denied/,
    );
    assert.equal(await db.galleryItem.count(), 0);
    await db.user.update({where:{id:"a"},data:accountChanges({bio:"Private study",preferredLocale:"nb-NO",showCreditUpdates:false})});
    const saved=await db.user.findUniqueOrThrow({where:{id:"a"},select:{bio:true,preferredLocale:true,showCreditUpdates:true}});
    assert.deepEqual(saved,{bio:"Private study",preferredLocale:"nb-NO",showCreditUpdates:false});
    const [a,b]=await Promise.all(["a","b"].map(id=>personalWorkspace(db,id)));
    assert.ok(a.jobs.some(job=>job.toolId==="room-reimagination"));
    assert.ok(a.assets.some(asset=>asset.id==="asseta"));
    assert.ok(b.assets.some(asset=>asset.id==="assetb"));
    assert.ok(!b.assets.some(asset=>asset.id==="asseta"));
    assert.ok(!b.jobs.some(job=>a.jobs.some(owned=>owned.id===job.id)));
    const spare = await db.asset.create({data:{
      workspaceId: actor.workspaceId, ownerId: actor.userId, origin:"USER", state:"VALIDATED",
      privateObjectKey:"private/wa/temporary-profile.png", mimeType:"image/png", byteSize: 8n,
    }});
    const removedProfileKeys = [];
    const discard = (userId,id) => discardProfileImage(db,userId,id,async key=>{removedProfileKeys.push(key);});
    await discard(other.userId,spare.id);
    await discard(actor.userId,"asseta");
    await discard(actor.userId,spare.id);
    assert.deepEqual(removedProfileKeys,[], "an unmarked projectless asset is never disposable");
    await db.uploadIntent.create({data:{id:profileDraftId(spare.id),assetId:spare.id,workspaceId:actor.workspaceId,actorId:actor.userId,expiresAt:new Date(Date.now()+60_000)}});
    await db.user.update({where:{id:actor.userId},data:{profilePhotoId:spare.id}});
    await discard(actor.userId,spare.id);
    assert.deepEqual(removedProfileKeys,[]);
    await db.user.update({where:{id:actor.userId},data:{profilePhotoId:null}});
    await db.asset.update({where:{id:spare.id},data:{retentionUntil:new Date(Date.now()+60_000)}});
    await discard(actor.userId,spare.id);
    assert.deepEqual(removedProfileKeys,[]);
    await db.asset.update({where:{id:spare.id},data:{retentionUntil:null}});
    await discard(actor.userId,spare.id);
    assert.deepEqual(removedProfileKeys,[spare.privateObjectKey]);
    assert.equal((await db.asset.findUniqueOrThrow({where:{id:spare.id}})).state,"DELETED");
    const alreadySaved = await db.asset.create({data:{
      workspaceId: actor.workspaceId, ownerId: actor.userId, origin:"USER", state:"VALIDATED",
      privateObjectKey:"private/wa/saved-profile.png", mimeType:"image/png", byteSize:8n,
    }});
    const originalIntent = await db.uploadIntent.create({data:{id:profileDraftId(alreadySaved.id),assetId:alreadySaved.id,workspaceId:actor.workspaceId,actorId:actor.userId,expiresAt:new Date(),completedAt:new Date()}});
    await db.$transaction(tx => commitProfileImages(tx,actor.userId,[alreadySaved.id]));
    const savedIntent = await db.uploadIntent.findUniqueOrThrow({where:{assetId:alreadySaved.id}});
    assert.deepEqual(savedIntent, {...originalIntent, id:"profile-saved-" + alreadySaved.id});
    await discard(actor.userId,alreadySaved.id);
    assert.deepEqual(removedProfileKeys,[spare.privateObjectKey], "a committed image is kept even after detaching");

    // Real store queries on the isolated database. Seed a dedicated project so
    // this suite can grow additional jobs without changing these page counts.
    const shelf = await db.project.create({data:{workspaceId:actor.workspaceId,name:"Reading nook 100%"}});
    const now = Date.now();
    await db.asset.createMany({data:Array.from({length:27}, (_, index) => ({
      id:"library-" + index, projectId:shelf.id, workspaceId:actor.workspaceId, ownerId:actor.userId,
      state:"VALIDATED", origin:"USER", mimeType:"image/jpeg", byteSize:128n,
      createdAt:new Date(now - (30 - index) * 3600_000),
      privateObjectKey:"private/fixture/library-" + index,
    }))});
    await db.asset.update({where:{id:"library-0"},data:{createdAt:new Date(now - 99 * 86_400_000)}});
    await db.renderJob.create({data:{id:"library-result",workspaceId:actor.workspaceId,projectId:shelf.id,
      toolId:"room-reimagination",sourceAssetId:"library-25",outputAssetId:"library-26",state:"SUCCEEDED"}});
    const list = (query = {}, userId = actor.userId) =>
      ownedImages(db,userId,new URLSearchParams({project:shelf.id,locale:"en",...query}));
    const first = await list();
    for (const [user, expected] of [[actor.userId, ["library-26"]], [other.userId, []]]) {
      const accountWide = await ownedImages(db, user, new URLSearchParams({q:"BRARY-26", kind:"result"}));
      assert.deepEqual(accountWide.images.map(image => image.id), expected);
      assert.equal(accountWide.projects.some(item => item.id === shelf.id), user === actor.userId);
    }
    assert.equal(first.total,27);
    assert.equal(first.images.length,24);
    assert.equal(first.images[0].renderId,"library-result");
    assert.equal(first.images[0].title,"Room Reimagination · Reading nook 100% · BRARY-26");
    assert.equal(new Set(first.images.map(image => image.title)).size,first.images.length);
    assert.deepEqual((await list({q:"brary-26"})).images.map(image => image.id),["library-26"]);
    assert.equal(first.images[0].favorite,false);
    assert.ok(first.images[0].createdAt.endsWith("Z"));
    assert.equal("privateObjectKey" in first.images[0], false);
    assert.ok(first.projects.some(p => p.id === shelf.id));
    assert.equal((await list({page:"2"})).images.length,3);
    assert.equal((await list({page:"3"})).total,27);
    assert.equal((await list({q:"100%"})).total,27);
    assert.equal((await list({q:"%_"})).total,0);
    assert.equal((await list({q:"Room Reimagination"})).total,1);
    assert.equal((await list({sort:"oldest",kind:"upload"})).images[0].id,"library-0");
    assert.equal((await list({kind:"upload",days:"30"})).total,25);
    assert.equal((await list({kind:"result",id:"library-26"})).total,1);
    assert.equal((await list({id:alreadySaved.id,project:""})).total,0,"exclude projectless profile uploads");
    assert.equal((await list({},other.userId)).total,0);
    assert.ok(!(await list({},other.userId)).projects.some(p => p.id === shelf.id));
    const update = (ids,favorite,user = actor.userId) => setImageFavorites(db,user,{ids,favorite});
    await assert.rejects(update(["library-1","assetb"],true), {status:404});
    assert.equal((await list({favorite:"1"})).total,0,"foreign batch rolls back all changes");
    assert.deepEqual(await update(["library-0","library-26","library-0"],true),{updated:2});
    await update(["library-26"],true);
    assert.equal((await list({favorite:"1"})).total,2);
    assert.equal((await list({favorite:"1",kind:"result"})).total,1);
    await update(["library-0"],false);
    assert.equal((await list({favorite:"1"})).total,1);
    // Overlapping API calls express an absolute target state, never a toggle.
    // This disposable fixture queues transactions on one PostgreSQL connection.
    const overlap = await Promise.all([
      update(["library-4","library-5"],true),
      update(["library-5","library-6"],true),
    ]);
    assert.deepEqual(overlap,[{updated:2},{updated:2}]);
    assert.equal((await list({favorite:"1"})).total,4);
    await assert.rejects(update(["library-26"],false,other.userId),{status:404});
    await db.project.update({where:{id:shelf.id},data:{archivedAt:new Date()}});
    assert.equal((await list()).total,0);
    await assert.rejects(update(["library-26"],false),{status:404});
    await db.project.update({where:{id:shelf.id},data:{archivedAt:null,deletedAt:new Date()}});
    assert.equal((await list()).total,0);
    await assert.rejects(update(["library-26"],false),{status:404});
    console.log("Owned library search, pagination, generated provenance, favorite rollback, archive and account isolation passed.");
    await memory.exec(await readFile(new URL("../prisma/migrations/20261130_support_and_privacy/migration.sql",import.meta.url),"utf8"));
    await memory.exec(await readFile(new URL("../prisma/migrations/20261201_guest_studio/migration.sql",import.meta.url),"utf8"));
    await checkSponsoredRendering(db, actor, other, input, io);
    await checkGuestStudio(db,input,io);
    await checkStudioSources(db);
    const expiry = await resultExpiry(db,done.outputAssetId);
    assert(expiry && expiry.getTime()>Date.now()+29*86400000);
    assert.equal(await expirePrivateResult(db,()=>assert.fail("premature deletion")),false);
    await db.auditEvent.update({where:{id:privateReadyId(done.outputAssetId)},data:{occurredAt:new Date(Date.now()-31*86400000)}});
    const expired = await createPrismaMediaRepository(db).findAsset(done.outputAssetId);
    assert.equal(authorizeAsset(actor,expired),false);
    await db.asset.update({where:{id:done.outputAssetId},data:{retentionUntil:new Date(Date.now()+60000)}});
    assert.equal(await expirePrivateResult(db,()=>assert.fail("held bytes")),false);
    await db.asset.update({where:{id:done.outputAssetId},data:{retentionUntil:null}});
    await assert.rejects(expirePrivateResult(db,async () => {throw Error("storage unavailable");}),/storage unavailable/);
    const keys=[];
    assert.equal(await expirePrivateResult(db,async key=>keys.push(key)),true);
    assert.deepEqual(keys,[writes[0],writes[1]]);
    assert.equal(await expirePrivateResult(db,()=>assert.fail("replayed deletion")),false);
    assert.equal((await db.asset.findUniqueOrThrow({where:{id:done.outputAssetId}})).state,"DELETED");
    await checkStoredRenderVersions(db);
    await memory.exec(await readFile(new URL("../prisma/migrations/20261204_provider_funded_guest_reservations/migration.sql",import.meta.url),"utf8"));
    await checkStudioBatches(db);

  } finally {
    await db?.$disconnect();
    await socket.stop();
    await memory.close();
  }
});


async function checkStoredRenderVersions(db) {
  const workspaceId="wa",projectId="pa",assetId=randomUUID(),jobId=randomUUID();
  const key=`private/${workspaceId}/${assetId}.webp`;
  const masterKey=legacyRenderMasterKey(workspaceId,assetId);
  const correctedKey=correctedRenderKey(workspaceId,assetId);
  const width=640,height=480,mimeType="image/webp";
  const master=await sharp({create:{width,height,channels:3,background:"#41453c"}}).webp().toBuffer();
  const oldMarked=await sharp(master).modulate({brightness:1.1}).webp().toBuffer();
  const storage=new Map([[masterKey,master],[key,oldMarked]]);
  const read=async key=>storage.has(key) ? new Response(storage.get(key)).body : null;
  const write=async (key,bytes)=>storage.set(key,bytes);
  const remove=async key=>storage.delete(key);
  const charges=await db.testRenderAttempt.count();
  await db.asset.create({data:{id:assetId,workspaceId,projectId,ownerId:"a",state:"VALIDATED",privateObjectKey:key,mimeType,
    byteSize:oldMarked.length,sha256:outputHash(oldMarked),width,height,versions:{create:[
      {version:1,privateObjectKey:masterKey,mimeType,byteSize:master.length},
      {version:2,privateObjectKey:key,mimeType,byteSize:oldMarked.length,sha256:outputHash(oldMarked)},
    ]}}});
  await db.renderJob.create({data:{id:jobId,workspaceId,projectId,toolId:"room-reimagination",outputAssetId:assetId,
    state:"SUCCEEDED",submissionSettings:{outputPolicy:galleryWatermarkPolicy}}});
  await db.auditEvent.create({data:{id:privateReadyId(assetId),workspaceId,action:"studio.result.private-ready",
    targetType:"asset",targetId:assetId}});
  assert.equal(await correctRetainedGalleryExport(db,{read,async write(){throw Error("synthetic export storage failure");}}),"unavailable");
  assert.equal((await db.assetVersion.count({where:{assetId}})),2);
  await db.auditEvent.updateMany({where:{targetId:assetId,action:"render.export.correction-unavailable"},data:{occurredAt:new Date(Date.now()-2*86400000)}});
  assert.equal(await correctRetainedGalleryExport(db,{read,write}),"corrected");
  const asset=await db.asset.findUniqueOrThrow({where:{id:assetId}});
  assert.equal(asset.privateObjectKey,key,"older deployment continues using its original marked export");
  assert.equal(asset.sha256,outputHash(oldMarked));
  const corrected=await currentMarkedExport(db,asset);
  assert.equal(corrected.privateObjectKey,correctedKey);
  assert.equal(corrected.sha256,outputHash(storage.get(correctedKey)));
  assert.deepEqual(await sharp(storage.get(correctedKey)).metadata().then(({width,height})=>[width,height]),[width,height]);
  const exportAudit=await db.auditEvent.findFirstOrThrow({where:{targetId:assetId,action:"render.export.created"}});
  assert.equal(exportAudit.metadata.qr.verified,true);
  assert.equal(exportAudit.metadata.master.sha256,outputHash(master));
  assert.equal(await correctRetainedGalleryExport(db,{read,write}),"none");
  assert.equal(await db.testRenderAttempt.count(),charges);
  await db.auditEvent.update({where:{id:privateReadyId(assetId)},data:{occurredAt:new Date("2020-01-01")}});
  assert.equal(await expirePrivateResult(db,remove),true);
  assert.equal(storage.size,0,"expiry removes both delivered versions and the clean master");
  const pendingAsset=randomUUID(),pendingJob=randomUUID();
  await db.renderJob.create({data:{id:pendingJob,workspaceId,projectId,toolId:"room-reimagination",outputAssetId:pendingAsset,
    state:"RUNNING",providerJobId:"fixture-pending-expiry"}});
  await db.auditEvent.create({data:{id:renderMasterIntentId(pendingAsset),workspaceId,action:"render.master.prepared",
    targetType:"asset",targetId:pendingAsset,metadata:{jobId:pendingJob},occurredAt:new Date("2020-01-01")}});
  storage.set(renderMasterKey(workspaceId,pendingAsset),master);
  storage.set(`private/${workspaceId}/${pendingAsset}.webp`,oldMarked);
  assert.equal(await expireUnfinishedRender(db,remove),true);
  assert.equal(storage.size,0);
  assert.equal(await expireUnfinishedRender(db,remove),false);
  assert.equal((await db.renderJob.findUniqueOrThrow({where:{id:pendingJob}})).state,"FAILED");
}

async function checkSponsoredRendering(db, actor, other, input, io) {
  const id = "noncommercial-fixture";
  await db.$executeRaw`INSERT INTO "RetailSupplierBudget" (id,active,"startsAt","endsAt","maxAttempts","maxMicrousd","maxUnitMicrousd")
    VALUES (${id},true,now()-interval '1 minute',now()+interval '10 minutes',2,198000,99000)`;
  const env = {APP_ENV:"production",VERCEL_ENV:"production",VERCEL_PROJECT_ID:"prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0",
    MEDIA_UPLOADS_ENABLED:"true",VERCEL:"1",MNML_RENDERING_ENABLED:"true",MNML_SUBMISSION_ENABLED:"true",
    MNML_NONCOMMERCIAL_BUDGET_ID:id,MNMLAPI:"fixture",BLOB_STORE_ID:productionStore,
    DATABASE_URL:"postgresql://vastunord_prod_runtime:fixture@"+productionPool+"/neondb?sslmode=require"};
  const config = {fundingSource:"noncommercial",campaignId:id,quoteMicrousd:99000,key:"fixture",allowanceSecret:"isolated-allowance-fixture-secret-only"};
  const brief = parseRender({...input,id:randomUUID(),prompt:"Sponsored study"});
  let submissions = 0;
  const provider = {...io,async submit(){submissions++;return {id:"76541",status:"queued",charged_usd:0.099};}};
  const submit = (b=brief, f=config, svc=provider) => startJob(db,f,actor,b,svc);
  const baselineAcceptance = await db.testRenderAttempt.count();
  const baselinePaid = await db.paidRenderReservation.count();
  assert.equal(noncommercialBudgetId({...env,MNML_RETAIL_BUDGET_ID:id}),null);
  assert.equal(noncommercialBudgetId({...env,MNML_TEST_CAMPAIGN_ID:id}),null);
  assert.equal(noncommercialBudgetId({...env,MNML_NONCOMMERCIAL_BUDGET_ID:"retail"}),null);
  assert.equal(noncommercialBudgetId(env),id,"isolated fixture configuration is pinned");
  assert.equal(guestBudgetId(env),null,"verified-user funding does not implicitly open public guest dispatch");
  assert.equal(guestBudgetId({...env,MNML_GUEST_SUBMISSION_ENABLED:"true"}),id);
  assert.equal(await studioPersistenceReady(db),true,"schema supports owned rendering");
  assert.equal(await noncommercialSupplyReady(db,env),true,"shared provider capacity is funded");
  assert.equal(await renderFunding(db,actor.userId,env),null);
  await assert.rejects(submit(),/verified account/);
  await db.user.update({where:{id:actor.userId},data:{emailVerified:true}});
  assert.deepEqual(await renderFunding(db,actor.userId,env),{source:"noncommercial",id});
  await assert.rejects(submit(brief,{...config,quoteMicrousd:99001}),/Unsupported/);
  assert.equal(await db.renderJob.findUnique({where:{id:brief.id}}),null);
  assert.equal((await submit()).state,"RUNNING");
  assert.equal((await submit()).state,"RUNNING");
  assert.equal(submissions,1);
  assert.deepEqual(await existingRenderFunding(db,actor.userId,brief.projectId,brief.id),{source:"noncommercial",id});
  assert.equal(await existingRenderFunding(db,other.userId,brief.projectId,brief.id),null);
  assert.equal((await jobUsage(db,actor.userId,brief.id)).source,"NONCOMMERCIAL");
  assert.equal(await jobUsage(db,other.userId,brief.id),null);
  assert.ok((await usageHistory(db,actor.userId,7,0)).rows.some(row=>row.jobId===brief.id && row.source==="NONCOMMERCIAL"));
  assert.equal((await personalAllowance(db,actor.userId)).paid.held,0);
  const ambiguous = parseRender({...input,id:randomUUID(),prompt:"Uncertain sponsored study"});
  const interrupted = {...provider,async submit(){submissions++;throw new DOMException("Timed out","TimeoutError");}};
  await assert.rejects(submit(ambiguous,config,interrupted),{name:"TimeoutError"});
  await assert.rejects(submit(ambiguous,config,interrupted),/reconciliation/);
  assert.equal(submissions,2);
  assert.equal((await db.retailSupplierAttempt.findUnique({where:{jobId:ambiguous.id}})).state,"UNCERTAIN");
  assert.equal(await renderFunding(db,actor.userId,env),null);
  const exhausted = parseRender({...input,id:randomUUID(),prompt:"No more capacity"});
  await assert.rejects(submit(exhausted),/exhausted/);
  assert.equal(await db.renderJob.findUnique({where:{id:exhausted.id}}),null);
  assert.equal(submissions,2);
  const timedId="noncommercial-expiry";
  await db.$executeRaw`INSERT INTO "RetailSupplierBudget" (id,active,"startsAt","endsAt","maxAttempts","maxMicrousd","maxUnitMicrousd")
    VALUES (${timedId},true,now()-interval '2 hours',now()+interval '10 minutes',1,99000,99000)`;
  const timedBrief=parseRender({...input,id:randomUUID(),prompt:"Window closes during private image retrieval"});
  const timedConfig={...config,campaignId:timedId};
  // Fetching a privately owned source can take time after reservation and before dispatch.
  await assert.rejects(submit(timedBrief,timedConfig,{...provider,async readSource(key) {
    await db.$executeRaw`UPDATE "RetailSupplierBudget" SET "endsAt"=now()-interval '1 minute' WHERE id=${timedId}`;
    return io.readSource(key);
  }}),/reconciliation/);
  assert.equal((await db.retailSupplierAttempt.findUnique({where:{jobId:timedBrief.id}})).state,"RESERVED");
  assert.equal(await renderFunding(db,actor.userId,{...env,MNML_NONCOMMERCIAL_BUDGET_ID:timedId}),null);
  assert.equal(submissions,2,"expired authorization cannot dispatch or release a slot");
  assert.equal(await db.testRenderAttempt.count(),baselineAcceptance);
  assert.equal(await db.paidRenderReservation.count(),baselinePaid);
  const successful=await syncJob(db,"fixture",actor,brief.projectId,brief.id,{...provider,async check(){
    return {id:"76541",status:"succeeded",charged_usd:0.099,outputs:[{media:"image",url:"https://api.mnml.ai/v2/files/76541?exp=1&sig=fixture"}]};
  }});
  assert.equal(successful.state,"SUCCEEDED");
  console.log("Sponsored private dispatch, verification, shared ceilings, replay, uncertainty, owner ledger and funding isolation passed.");
}
