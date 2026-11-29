import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {mkdtemp, readFile, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createRequire} from "node:module";
import test from "node:test";
import { reserveConsultation, pranaLimits, type QuotaStore } from "../src/server/prana-quota.ts";

type RecordValue = Awaited<ReturnType<QuotaStore["read"]>>;
const secret = "s".repeat(32);
const hour = 3_600_000;
function privateObject(initial: RecordValue = null) {
  let current = initial, version = 0;
  // Independent clients share only the backing object's atomic ETag precondition.
  return (): QuotaStore => ({
    async read() { return structuredClone(current); },
    async save(window, etag) {
      if (current?.etag !== etag) return false;
      current = {window, etag:"v" + ++version};
      return true;
    },
  });
}

test("parallel clients cannot overspend an hourly account, visitor or aggregate budget", async () => {
  for (const dimension of ["account","visitor","aggregate"]) {
    const connect = privateObject();
    const limit = dimension === "aggregate" ? pranaLimits.totalPerHour : pranaLimits.perHour;
    const ask = (i: number) => reserveConsultation(connect(), dimension === "visitor" ? "shared" : "net-"+i,
      secret, 0, dimension === "account" ? "same-account" : "acct-"+i);
    for (let i=0; i<limit-1; i++) assert(await ask(i));
    const competing = await Promise.all(Array.from({length:12}, (_, i) => ask(i+limit)));
    assert.equal(competing.filter(Boolean).length,1,dimension);
    assert.equal(await ask(103),false);
  }
});

test("the daily aggregate persists across hours and resets at UTC midnight", async () => {
  const connect = privateObject();
  for(let i=0; i<pranaLimits.totalPerDay; i++) {
    assert(await reserveConsultation(connect(),"net-"+i,secret,hour*Math.floor(i/pranaLimits.totalPerHour)));
  }
  assert.equal(await reserveConsultation(connect(),"new",secret,23*hour),false);
  assert(await reserveConsultation(connect(),"new",secret,24*hour));
  await assert.rejects(reserveConsultation(connect(),"new",secret,23*hour));
});

test("daily account and visitor limits survive independent storage clients and auth rate-limit cleanup", async () => {
  const directory = await mkdtemp(join(tmpdir(),"vn-prana-"));
  const key = join(directory,"quota.json");
  const require = createRequire(import.meta.url);
  const prismaDev = createRequire(createRequire(require.resolve("prisma/package.json")).resolve("@prisma/dev"));
  const {PGlite} = prismaDev("@electric-sql/pglite");
  const db = await PGlite.create();
  const connect = (): QuotaStore => ({
    async read() {
      try {return JSON.parse(await readFile(key,"utf8"));}
      catch (error) {if((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error;}
    },
    async save(window,etag) {
      if ((await this.read())?.etag !== etag) return false;
      await writeFile(key,JSON.stringify({window,etag:String(Number(etag || 0)+1)})); return true;
    }
  });
  try {
    for(let i=0; i<pranaLimits.perDay; i++) {
      const timestamp=hour*Math.floor(i/pranaLimits.perHour);
      assert(await reserveConsultation(connect(),"mobile-network-"+i,secret,timestamp,"account-one"));
      assert(await reserveConsultation(connect(),"visitor-network",secret,timestamp));
    }
    await db.exec('CREATE TABLE "RateLimit" (id text UNIQUE, "lastRequest" bigint); INSERT INTO "RateLimit" VALUES (\'auth-fixture\',0); DELETE FROM "RateLimit" WHERE "lastRequest"<3600000;');
    assert.deepEqual((await db.query('SELECT id FROM "RateLimit"')).rows,[]);
    assert.equal(await reserveConsultation(connect(),"fresh-network",secret,23*hour,"account-one"),false);
    assert.equal(await reserveConsultation(connect(),"visitor-network",secret,23*hour),false);
    assert(!/account-one|visitor-network|mobile-network/u.test(await readFile(key,"utf8")));
    assert(await reserveConsultation(connect(),"visitor-network",secret,24*hour,"account-one"));
  } finally {await db.close();await rm(directory,{recursive:true,force:true});}
});

test("an active old hourly allowance survives transition; corruption and unverified stores fail closed", async () => {
  const legacy = createHmac("sha256",secret).update("prana:0:visitor").digest("hex");
  const connect = privateObject({etag:"prior", window:{hour:0,callers:Array(5).fill(legacy)}});
  assert.equal(await reserveConsultation(connect(),"visitor",secret,0),false);
  assert(await reserveConsultation(connect(),"visitor",secret,hour));
  const damaged = privateObject({etag:"prior",window:{day:0,entries:[{hour:1,visitor:"plaintext"}]}});
  await assert.rejects(reserveConsultation(damaged(),"visitor",secret,hour));
  await assert.rejects(reserveConsultation(connect(),"visitor","short",hour));
});
