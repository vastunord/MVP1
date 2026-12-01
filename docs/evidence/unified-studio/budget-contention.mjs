// Run against a fresh local fixture using node --experimental-strip-types.
// VN_FIXTURE_SOCKET is a private Unix socket directory under the temporary directory.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, readdir, realpath, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, sep } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { PrismaClient } from "../../../apps/web/src/generated/prisma/client.ts";
import { checkStudioExposure, readStudioExposure } from "../../../apps/web/src/server/studio-daily-cost.ts";

const require = createRequire(new URL("../../../apps/web/package.json", import.meta.url));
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
