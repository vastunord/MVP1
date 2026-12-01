import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {resolveReportOperator} from "../scripts/resolve-report-operator.mjs";
import {parseReportFilter} from "../src/lib/report-explorer.ts";
import {studioAuthQuery,studioReturn} from "../src/lib/studio-return.ts";

test("filters accept only known contexts, valid local dates and bounded page sizes",()=>{
  assert.equal(parseReportFilter({tab:"enquiries",state:"open",search:"  fixture  ",from:"2024-02-29"}).search,"fixture");
  for(const body of [{tab:"admin"},{tab:"activity",state:"open"},{tab:"enquiries",page:0},{tab:"prana",from:"2026-02-29"},
    {tab:"newsletter",from:"2026-12-02",to:"2026-12-01"},{tab:"transactions",ascending:"yes"}])assert.equal(parseReportFilter(body),null);
});
test("only the canonical report returns through Google, email and password sign-in",()=>{
  assert.equal(studioAuthQuery(false,"/admin/contacts"),"returnTo=%2Fadmin%2Fcontacts");
  for(const s of ["/admin","/admin/contacts?email=private","//admin/contacts","/admin/contacts/other"])assert.equal(studioReturn(s),null);
});
test("read-only enrollment requires one verified owner with a password account and a personal workspace",async()=>{
  const req=createRequire(import.meta.url),dep=createRequire(createRequire(req.resolve("prisma/package.json")).resolve("@prisma/dev"));
  const db=await dep("@electric-sql/pglite").PGlite.create();
  try{
    await db.exec('CREATE TABLE "User"(id text,email text,"emailVerified" boolean,"deletionRequestedAt" timestamptz);CREATE TABLE "Account"("userId" text,"providerId" text,password text);CREATE TABLE "Workspace"("personalOwnerId" text);');
    await assert.rejects(resolveReportOperator(db,"random"));
    // Use a synthetic address; substitute only the lookup digest, preserving every predicate and DB type.
    const digest=s=>createHash("sha256").update(s).digest("hex");
    const testDb={query:(sql,values)=>{assert.equal(values.length,1);assert.match(values[0],/^[a-f0-9]{64}$/);return db.query(sql,[digest("owner@example.invalid")]);}};
    await db.exec(`INSERT INTO "User" VALUES ('fixture','owner@example.invalid',false,NULL);
      INSERT INTO "Workspace" VALUES ('fixture'); INSERT INTO "Account" VALUES ('fixture','google','');`);
    await assert.rejects(resolveReportOperator(testDb,"contact"));
    await db.exec('UPDATE "User" SET "emailVerified"=true');await assert.rejects(resolveReportOperator(testDb,"contact"));
    await db.exec(`INSERT INTO "Account" VALUES('fixture','credential','fixture-hash')`);
    assert.equal(await resolveReportOperator(testDb,"contact"),digest("fixture"));
    await db.exec('UPDATE "User" SET "deletionRequestedAt"=now()');await assert.rejects(resolveReportOperator(testDb,"contact"));
    await db.exec('UPDATE "User" SET "deletionRequestedAt"=NULL; DELETE FROM "Workspace"');await assert.rejects(resolveReportOperator(testDb,"contact"));
  }finally{await db.close();}
});
