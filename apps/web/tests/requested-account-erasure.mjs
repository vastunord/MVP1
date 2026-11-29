import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { readdir, readFile } from "node:fs/promises";
import { BlobNotFoundError } from "@vercel/blob";
import { eraseRequestedAccount } from "../scripts/requested-account-erasure.mjs";
import { privateEraser } from "../scripts/erase-production-account.mjs";

const require = createRequire(import.meta.url);
const deps = createRequire(
  createRequire(require.resolve("prisma/package.json")).resolve("@prisma/dev"),
);
const { PGlite } = deps("@electric-sql/pglite");
const stamp = "2026-11-29T00:00:00.000Z";
test("erasure requires the recorded request, preserves shared and financial records, and resumes partial Blob deletion", async () => {
  const db = await PGlite.create();
  try {
    const dir = new URL("../prisma/migrations/", import.meta.url);
    for (const e of (await readdir(dir, { withFileTypes: true }))
      .filter((e) => e.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name)))
      await db.exec(
        await readFile(new URL(e.name + "/migration.sql", dir), "utf8"),
      );
    await db.exec(`INSERT INTO "User"(id,email) VALUES('a','a@example.invalid'),('b','b@example.invalid'),('c','c@example.invalid');
      INSERT INTO "Workspace"(id,name,"personalOwnerId") VALUES('wa','private A','a'),('wb','private B','b'),('wc','private C','c');
      INSERT INTO "Project"(id,"workspaceId",name) VALUES('pa','wa','private description'),('pb','wb','private B');
      INSERT INTO "Asset"(id,"workspaceId","projectId","ownerId","privateObjectKey","mimeType","byteSize") VALUES
      ('imga','wa','pa','a','private/wa/a.png','image/png',13),('imgb','wb','pb','b','private/wb/b.png','image/png',13);
      INSERT INTO "AssetVersion"(id,"workspaceId","assetId",version,"privateObjectKey","mimeType","byteSize") VALUES('v','wa','imga',1,'private/wa/a-next.png','image/png',13);
      INSERT INTO "Account"(id,"accountId","providerId","userId","updatedAt") VALUES('auth','a','credential','a',now());
      INSERT INTO "Verification"(id,identifier,value,"expiresAt","updatedAt") VALUES('reset','reset-password:fixture','a',now(),now()),('other','other-key','a',now(),now());`);
    const options = { userId: "a", requestedAt: stamp, execute: true };
    const removed = new Set(),
      count = async (sql) => (await db.query(sql)).rows.length;
    const dry = () => eraseRequestedAccount(db, { ...options, execute: false });
    const run = (removeVerifiedBlob = async (k) => removed.add(k)) =>
      eraseRequestedAccount(db, { ...options, removeVerifiedBlob });
    assert.equal((await run()).state, "NO_MATCHING_REQUEST");
    await db.query(
      'UPDATE "User" SET "deletionRequestedAt"=$1 WHERE id=\'a\'',
      [stamp],
    );
    assert.equal((await run()).state, "NO_MATCHING_REQUEST");
    await db.exec(
      `INSERT INTO "AuditEvent"(id,"workspaceId","actorId",action,"targetType","targetId") VALUES('req','wa','a','ACCOUNT_DELETION_REQUESTED','User','a');`,
    );
    assert.equal(
      (
        await eraseRequestedAccount(db, {
          ...options,
          requestedAt: "2026-11-29T01:00:00.000Z",
          execute: false,
        })
      ).state,
      "NO_MATCHING_REQUEST",
    );
    assert.equal((await dry()).state, "READY");
    await db.exec(
      `INSERT INTO "Membership"("userId","workspaceId",role) VALUES('b','wa','MEMBER');`,
    );
    assert.ok((await run()).holds.includes("sharedOwnership"));
    await db.exec(
      `DELETE FROM "Membership"; UPDATE "Asset" SET "retentionUntil"=now()+interval '1 day' WHERE id='imga'`,
    );
    assert.ok((await run()).holds.includes("retainedAssets"));
    await db.exec(`UPDATE "Asset" SET "retentionUntil"=NULL WHERE id='imga';
      INSERT INTO "BillingAgreement"(id,"userId",provider,"merchantId","planSnapshot",state) VALUES('bill','a','stripe','fixture','{}','ACTIVE')`);
    assert.ok((await run()).holds.includes("openAgreement"));
    await db.exec(
      `UPDATE "BillingAgreement" SET state='STOPPED' WHERE id='bill';`,
    );
    assert.equal(removed.size, 0);
    await assert.rejects(
      run(async (k) => {
        if (removed.size) throw Error("fixture interrupted");
        removed.add(k);
      }),
      /interrupted/,
    );
    assert.equal(
      await count("SELECT id FROM \"AssetVersion\" WHERE id='v'"),
      1,
    );
    const result = await run();
    assert.equal(result.state, "ERASED_WITH_RETENTION");
    assert.equal(removed.size, 2);
    assert.equal((await run()).state, "ERASED_WITH_RETENTION");
    assert.equal(await count("SELECT id FROM \"Project\" WHERE id='pa'"), 0);
    assert.equal(await count("SELECT id FROM \"Asset\" WHERE id='imgb'"), 1);
    assert.equal(
      await count("SELECT id FROM \"BillingAgreement\" WHERE id='bill'"),
      1,
    );
    assert.match(
      (await db.query("SELECT email FROM \"User\" WHERE id='a'")).rows[0].email,
      /@erased\.invalid$/,
    );
    assert.equal(
      await count("SELECT id FROM \"Verification\" WHERE id='reset'"),
      0,
    );
    assert.equal(
      await count("SELECT id FROM \"Verification\" WHERE id='other'"),
      1,
    );
    assert.equal(await count("SELECT id FROM \"Account\" WHERE id='auth'"), 0);
    await db.query(
      'UPDATE "User" SET "deletionRequestedAt"=$1 WHERE id=\'c\'',
      [stamp],
    );
    await db.exec(
      `INSERT INTO "AuditEvent"(id,"workspaceId","actorId",action,"targetType","targetId") VALUES('reqc','wc','c','ACCOUNT_DELETION_REQUESTED','User','c');`,
    );
    const eraseC = () =>
      eraseRequestedAccount(db, {
        ...options,
        userId: "c",
        removeVerifiedBlob: async () => assert.fail("unexpected delete"),
      });
    assert.equal((await eraseC()).state, "ERASED");
    assert.equal((await eraseC()).state, "ABSENT");
  } finally {
    await db.close();
  }
});

test("erasure refuses foreign host, unsafe paths and changed object versions; exact absence is idempotent", async () => {
  const key = "private/wa/a.png",
    host = "qklxl0wuzpdw4kp2.private.blob.vercel-storage.com";
  let currentHost = "example.invalid",
    calls = 0,
    exists = true,
    changed = true;
  const remove = privateEraser(
    {},
    {
      head: async () => {
        if (!exists) throw new BlobNotFoundError();
        return {
          url: "https://" + currentHost + "/" + key,
          pathname: key,
          etag: "fixture-etag",
        };
      },
      del: async (url, opts) => {
        calls++;
        assert.equal(url, "https://" + host + "/" + key);
        assert.equal(opts.ifMatch, "fixture-etag");
        if (changed) throw Error("Fixture ETag precondition failed");
        exists = false;
      },
    },
  );
  await assert.rejects(remove(key), /binding mismatch/);
  await assert.rejects(remove("private/wa/../wb/test.png"), /Unverified/);
  assert.equal(calls, 0);
  currentHost = host;
  await assert.rejects(remove(key), /precondition/);
  assert.equal(exists, true);
  changed = false;
  await remove(key);
  await remove(key);
  assert.equal(calls, 2);
});
