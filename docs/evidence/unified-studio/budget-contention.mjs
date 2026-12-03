// Run against a fresh local fixture using node --experimental-strip-types.
// VN_FIXTURE_SOCKET is a private Unix socket directory under the temporary directory.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { readFile, readdir, realpath, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, sep } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { PrismaClient } from "../../../apps/web/src/generated/prisma/client.ts";
import { checkStudioExposure, readStudioExposure } from "../../../apps/web/src/server/studio-daily-cost.ts";

import { admitGuestBatch, expireUnclaimedGuestJob, guestBatchRequest } from "../../../apps/web/src/server/studio-batches.ts";
import { guestDailyAllowance, guestIdentity, guestToken, tokenHash } from "../../../apps/web/src/server/guest-studio.ts";
import { intakeSelection, prepareSourceBatch, receiveSource } from "../../../apps/web/src/server/studio-source-intake.ts";
import { renderConsentVersion } from "../../../apps/web/src/lib/render-processing-consent.ts";
import { renderSourceRevisions } from "../../../apps/web/src/server/studio-render-source.ts";
import { newRenderConsent, verifyRenderConsent } from "../../../apps/web/src/server/studio-render-consent.ts";

const require = createRequire(new URL("../../../apps/web/package.json", import.meta.url));
const sharp=require("sharp");
const { PrismaPg } = require("@prisma/adapter-pg");
const { Client } = createRequire(require.resolve("@prisma/adapter-pg"))("pg");
const socket = await realpath(process.env.VN_FIXTURE_SOCKET);
assert(socket.startsWith(resolve(tmpdir()) + sep));
const owner = await stat(socket);
assert(owner.isDirectory() && owner.uid === process.getuid() && (owner.mode & 0o077) === 0);
const settings = {host:socket, port:56781, user:"fixture",database:"postgres",ssl:false};
const migrationClient = new Client(settings);
const db = new PrismaClient({adapter:new PrismaPg({...settings,max:8})});
try {
  await migrationClient.connect();
  const identity = await migrationClient.query("SELECT current_user AS role, inet_server_addr() AS address, current_database() AS name, (SELECT count(*) FROM information_schema.tables WHERE table_schema='public')::int AS tables");
  assert.deepEqual(identity.rows[0], {role:"fixture",address:null,name:"postgres",tables:0});
  const migrations = new URL("../../../apps/web/prisma/migrations/",import.meta.url);
  const directories = (await readdir(migrations,{withFileTypes:true})).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  for (const directory of directories) await migrationClient.query(await readFile(new URL(directory+"/migration.sql",migrations),"utf8"));
  const budget="noncommercial-contention-guest";
  await db.$executeRaw`INSERT INTO "RetailSupplierBudget"(id,active,"startsAt","endsAt","maxAttempts","maxMicrousd","maxUnitMicrousd")
    VALUES(${budget},true,now()-interval '1 day',now()+interval '1 day',5,495000,99000)`;
  const secret="independent-fixture-only-not-a-production-secret";
  const principal=guestIdentity("email","contention@example.invalid",secret);
  const mailbox=guestToken();
  await db.verification.create({data:{id:"vn:studio-mail:session:"+tokenHash(mailbox),
    value:principal,identifier:"fixture",expiresAt:new Date(Date.now()+3600000)}});
  const bytes=await sharp({create:{width:80,height:80,channels:3,background:"#b9b6a8"}}).png().toBuffer();
  const selection=intakeSelection([{basis:"owned",size:bytes.length,type:"image/png",digest:createHash("sha256").update(bytes).digest("hex")}]);
  const draft=await db.$transaction(tx=>prepareSourceBatch(tx,principal,selection));
  const scope=await db.guestStudioSession.findUniqueOrThrow({where:{keyHash:tokenHash(draft.token)}});
  await receiveSource(db,scope.keyHash,principal,draft.ids[0],{bytes,size:bytes.length,contentType:"image/png"},async()=>{});
  const actor={workspaceId:scope.workspaceId,userId:"",guest:{sessionHash:scope.keyHash,mailboxToken:mailbox,
    ipHash:guestIdentity("ip","192.0.2.18",secret)}};
  const config={key:"fixture",campaignId:budget,fundingSource:"noncommercial",quoteMicrousd:99000};
  const source=await renderSourceRevisions(db,scope,draft.ids,principal);
  const admit=(count,consume)=>{
    const input=guestBatchRequest({id:randomUUID(),ids:draft.ids,prompt:"Timber geometry",ratio:"Auto",
      count,model:"fast",permission:"guest-owned-mnml-v1",declaration:renderConsentVersion});
    const snapshot={principal,session:scope.keyHash,request:input,source,lineage:null,locale:"en",scope:"isolated-contention"};
    const consent=verifyRenderConsent(snapshot,newRenderConsent(snapshot,secret),secret);
    return admitGuestBatch(db,config,actor,scope.projectId,principal,input,consume,consent);
  };
  await admit(4,async()=>{});
  const visitors=new Set();
  const finalUnit=await Promise.allSettled([1,1].map(count=>admit(count,async tx=>{
    const [session]=await tx.$queryRaw`SELECT pg_backend_pid() AS pid`;
    visitors.add(session.pid);
    const deadline=Date.now()+5000;
    while (visitors.size<2 && Date.now()<deadline) await wait(10);
    assert.equal(visitors.size,2);
  })));
  assert.equal(finalUnit.filter(item=>item.status==="fulfilled").length,1);
  assert.match(String(finalUnit.find(item=>item.status==="rejected").reason),/Daily Studio limit/);
  assert.equal((await guestDailyAllowance(db,principal)).remaining,0);
  const reserved=await db.retailSupplierAttempt.count({where:{budgetId:budget}});
  assert.equal(reserved,5);
  const [neverSent,uncertain]=await db.retailSupplierAttempt.findMany({where:{budgetId:budget},take:2,select:{jobId:true}});
  await db.renderJob.updateMany({where:{id:{in:[neverSent.jobId,uncertain.jobId]}},data:{createdAt:new Date(Date.now()-25*3600000)}});
  await db.retailSupplierAttempt.update({where:{jobId:uncertain.jobId},data:{state:"UNCERTAIN"}});
  assert.equal(await expireUnclaimedGuestJob(db),true);
  assert.equal(await expireUnclaimedGuestJob(db),false);
  assert.equal((await db.renderJob.findUniqueOrThrow({where:{id:neverSent.jobId}})).state,"CANCELLED");
  assert.equal((await db.retailSupplierAttempt.findUniqueOrThrow({where:{jobId:neverSent.jobId}})).settledMicrousd,0);
  assert.equal((await db.retailSupplierAttempt.findUniqueOrThrow({where:{jobId:uncertain.jobId}})).state,"UNCERTAIN");
  console.log("The expiry worker released only the never-dispatched hold and preserved the uncertain hold.");
  const {rows:[dst]}=await migrationClient.query(`
    WITH local_days(day,expect_hours) AS (VALUES (DATE '2026-03-29',23),(DATE '2026-10-25',25)),
    periods AS (
      SELECT day,expect_hours, day::timestamp AT TIME ZONE 'Europe/Oslo' AS start,
        (day+1)::timestamp AT TIME ZONE 'Europe/Oslo' AS end_at FROM local_days
    ) SELECT bool_and(extract(epoch FROM (end_at-start))/3600=expect_hours AND
      ((end_at-interval '1 second') AT TIME ZONE 'Europe/Oslo')::date=day AND
      (end_at AT TIME ZONE 'Europe/Oslo')::date=day+1) AS valid FROM periods`);
  assert.equal(dst.valid,true);
  console.log("Europe/Oslo spring and autumn calendar days roll over correctly at midnight after 23 and 25 hours.");
  // Move the purely local admission holds out of the separate company-cap scenario below.
  await db.retailSupplierAttempt.updateMany({where:{budgetId:budget},data:{state:"SETTLED",settledMicrousd:0}});
  console.log("Two independent PostgreSQL sessions raced for the same verified mailbox's fifth output unit. Exactly one request committed.");
  await db.testRenderCampaign.create({data:{id:"contention",model:"v4.5-fast",startsAt:new Date(),expiresAt:new Date(Date.now()+3600000),maxAttempts:6,maxMicrousd:594000,perAttemptMicrousd:99000}});
  await migrationClient.query(`INSERT INTO "TestRenderAttempt" (id,"campaignId","userId","requestHash","reservedMicrousd",state,"createdAt")
    SELECT 'old-'||i,'contention','fixture','synthetic',99000,'UNCERTAIN',NOW()-interval '48 hours' FROM generate_series(1,100) i`);
  const backends=new Set();
  const outcomes=await Promise.allSettled(Array.from({length:6},(_,i) => db.$transaction(async tx=>{
    const [session]=await tx.$queryRaw`SELECT pg_backend_pid() AS pid`;
    backends.add(session.pid);
    await tx.testRenderAttempt.create({data:{id:"race-"+i,campaignId:"contention",userId:"fixture",requestHash:"synthetic",reservedMicrousd:50000}});
    const deadline=Date.now()+5000;
    while (backends.size<6 && Date.now()<deadline) await wait(10);
    assert.equal(backends.size,6);
    await checkStudioExposure(tx);
  },{timeout:12000})));
  assert.equal(outcomes.filter(outcome=>outcome.status==="fulfilled").length,2);
  const rejected=outcomes.filter(outcome=>outcome.status==="rejected");
  assert.equal(rejected.length,4);
  for(const outcome of rejected) assert.match(String(outcome.reason),/Daily rendering capacity reached/);
  const snapshot=await db.$transaction(tx=>readStudioExposure(tx));
  assert.equal(snapshot.earlier,9900000n);
  assert.equal(snapshot.exposure,10000000n);
  assert.equal(await db.testRenderAttempt.count({where:{id:{startsWith:"race-"}}}),2);
  console.log("Six independent PostgreSQL sessions. Two reservations committed, four rolled back. Prior exposure USD 9.90, final exposure USD 10.00.");
} finally {
  await db.$disconnect();
  await migrationClient.end();
}
