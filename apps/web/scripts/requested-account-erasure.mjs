import { randomUUID } from "node:crypto";

// The caller supplies a single dedicated connection, already pinned to Production or a local fixture.
// No HTTP route or ordinary app credential can invoke this operator workflow.
export async function eraseRequestedAccount(
  db,
  { userId, requestedAt, execute = false, removeVerifiedBlob },
) {
  const stamp = new Date(requestedAt);
  if (
    !/^[\w-]{1,160}$/.test(userId) ||
    !Number.isFinite(stamp.getTime()) ||
    stamp.toISOString() !== requestedAt
  )
    throw Error("Invalid request selector");
  await db.query("BEGIN");
  try {
    const query = (sql, values = []) => db.query(sql, values);
    await query("SET LOCAL TIME ZONE 'UTC'");
    await query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)", [
      "erase-account/" + userId,
    ]);
    const {
      rows: [user],
    } = await query(
      `SELECT id,email,to_char("deletionRequestedAt",'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "deletionRequestedAt"
      FROM "User" WHERE id=$1 FOR UPDATE`,
      [userId],
    );
    if (!user) {
      await query("ROLLBACK");
      return { state: "ABSENT", deletedObjects: 0 };
    }
    const matches =
      user.deletionRequestedAt &&
      new Date(user.deletionRequestedAt).toISOString() === requestedAt;
    const {
      rows: [request],
    } = await query(
      `SELECT id,"workspaceId" FROM "AuditEvent" WHERE action='ACCOUNT_DELETION_REQUESTED'
      AND "targetType"='User' AND "targetId"=$1 AND "actorId"=$1 ORDER BY "occurredAt" DESC LIMIT 1`,
      [userId],
    );
    if (!matches || !request) {
      await query("ROLLBACK");
      return { state: "NO_MATCHING_REQUEST", deletedObjects: 0 };
    }
    const {
      rows: [complete],
    } = await query(
      `SELECT id FROM "AuditEvent" WHERE action='ACCOUNT_ERASURE_COMPLETED_WITH_RETENTION'
      AND "targetType"='User' AND "targetId"=$1`,
      [userId],
    );
    if (complete) {
      await query("ROLLBACK");
      return { state: "ERASED_WITH_RETENTION", deletedObjects: 0 };
    }
    const {
      rows: [ws],
    } = await query(
      'SELECT id FROM "Workspace" WHERE "personalOwnerId"=$1 FOR UPDATE',
      [userId],
    );
    if (!ws || request.workspaceId !== ws.id)
      throw Error("Requested personal workspace requires reconciliation");
    const w = ws.id;
    // Lock objects whose existing retention/ownership can change without inserting a child row.
    await query(
      'SELECT id FROM "Asset" WHERE "workspaceId"=$1 OR "ownerId"=$2 ORDER BY id FOR UPDATE',
      [w, userId],
    );
    await query(
      'SELECT id FROM "AssetVersion" WHERE "workspaceId"=$1 ORDER BY id FOR UPDATE',
      [w],
    );
    await query(
      'SELECT id FROM "BillingAgreement" WHERE "userId"=$1 ORDER BY id FOR UPDATE',
      [userId],
    );
    const {
      rows: [holds],
    } = await query(
      `SELECT
      EXISTS(SELECT 1 FROM "Membership" WHERE ("workspaceId"=$2 AND "userId"<>$1) OR ("workspaceId"<>$2 AND "userId"=$1 AND role='OWNER')) OR
      EXISTS(SELECT 1 FROM "Asset" WHERE ("workspaceId"=$2 AND ("ownerId" IS DISTINCT FROM $1 OR origin<>'USER')) OR ("workspaceId"<>$2 AND "ownerId"=$1)) OR
      EXISTS(SELECT 1 FROM "RenderJob" j JOIN "Asset" a ON a.id IN (j."sourceAssetId",j."outputAssetId") WHERE a."workspaceId"=$2 AND j."workspaceId"<>$2) AS "sharedOwnership",
      EXISTS(SELECT 1 FROM "Asset" WHERE "workspaceId"=$2 AND "retentionUntil">now()) AS "retainedAssets",
      EXISTS(SELECT 1 FROM "UploadIntent" WHERE "workspaceId"=$2 AND "expiresAt">now()) OR
      EXISTS(SELECT 1 FROM "RenderJob" WHERE "workspaceId"=$2 AND state IN ('QUEUED','RUNNING')) OR
      EXISTS(SELECT 1 FROM "TestRenderAttempt" WHERE "userId"=$1 AND state IN ('UNCERTAIN','RESERVED')) AS "pendingWork",
      EXISTS(SELECT 1 FROM "BillingAgreement" WHERE "userId"=$1 AND state IN ('PENDING','ACTIVE','PAST_DUE')) AS "openAgreement",
      EXISTS(SELECT 1 FROM "ConsentGrant" WHERE "userId"=$1 AND channel IN ('PINTEREST','YOUTUBE') AND state='GRANTED') AS "externalPublication"`,
      [userId, w],
    );
    const blocked = Object.entries(holds)
      .filter(([, value]) => value)
      .map(([key]) => key);
    const { rows: keys } = await query(
      `WITH keys AS (
      SELECT "privateObjectKey" AS key FROM "Asset" WHERE "workspaceId"=$1 AND "ownerId"=$2 AND origin='USER'
      UNION SELECT v."privateObjectKey" FROM "AssetVersion" v JOIN "Asset" a ON v."assetId"=a.id AND a."workspaceId"=v."workspaceId"
      WHERE a."workspaceId"=$1 AND a."ownerId"=$2 AND a.origin='USER')
      SELECT key, EXISTS(SELECT FROM "Asset" a WHERE a."privateObjectKey"=key AND (a."workspaceId"<>$1 OR a."ownerId" IS DISTINCT FROM $2 OR a.origin<>'USER'))
      OR EXISTS(SELECT FROM "AssetVersion" v JOIN "Asset" a ON a.id=v."assetId" WHERE v."privateObjectKey"=key AND
        (a."workspaceId"<>$1 OR a."ownerId" IS DISTINCT FROM $2 OR a.origin<>'USER')) AS shared FROM keys ORDER BY key`,
      [w, userId],
    );
    const prefix = "private/" + w + "/";
    if (
      !/^[\w-]{1,160}$/.test(w) ||
      keys.some(
        ({ key, shared }) =>
          shared ||
          !key.startsWith(prefix) ||
          !/^[\w-]{1,180}\.(?:jpe?g|png|webp|mp4)$/i.test(
            key.slice(prefix.length),
          ),
      )
    )
      blocked.push("unverifiedObjectBinding");
    if (blocked.length || !execute) {
      await query("ROLLBACK");
      return {
        state: blocked.length ? "HELD" : "READY",
        holds: blocked,
        plannedObjects: keys.length,
        deletedObjects: 0,
      };
    }
    if (typeof removeVerifiedBlob !== "function")
      throw Error("Verified private storage required");
    // Keep exact object pointers until every remote deletion is confirmed. On rollback, a retry
    // may find a previously removed object; absence must only be accepted on the verified store.
    for (const { key } of keys) await removeVerifiedBlob(key);
    const q = (s) => query(s, [userId]);
    const local = (s) => query(s, [w]);
    await q('DELETE FROM "Session" WHERE "userId"=$1');
    await q('DELETE FROM "Account" WHERE "userId"=$1');
    await query(
      `DELETE FROM "Verification" WHERE identifier=$1 OR (identifier LIKE 'reset-password:%' AND value=$2)`,
      [user.email, userId],
    );
    await q('DELETE FROM "TestRenderTester" WHERE "userId"=$1');
    await q('DELETE FROM "Membership" WHERE "userId"=$1');
    // Withdraw the requester's consent on shared assets without deleting the shared asset/review.
    await q(`UPDATE "GalleryItem" SET state='WITHDRAWN' WHERE "assetVersionId" IN
      (SELECT "assetVersionId" FROM "ConsentGrant" WHERE "userId"=$1 AND channel='GALLERY' AND state='GRANTED')`);
    await q(
      `UPDATE "ConsentGrant" SET state='REVOKED',"publicName"=NULL,"revokedAt"=COALESCE("revokedAt",now()) WHERE "userId"=$1`,
    );
    for (const table of [
      "GalleryItem",
      "EditorialReview",
      "ConsentGrant",
      "AssetVersion",
      "UploadIntent",
      "Asset",
    ])
      await local('DELETE FROM "' + table + '" WHERE "workspaceId"=$1');
    // Preserve accounting records, their source job identity and cumulative campaign consumption.
    await local(`DELETE FROM "RenderJob" j WHERE j."workspaceId"=$1
      AND NOT EXISTS (SELECT FROM "PaidRenderReservation" r WHERE r."jobId"=j.id)
      AND NOT EXISTS (SELECT FROM "TestRenderAttempt" a WHERE a.id=j.id)
      AND j."providerJobId" IS NULL AND j."chargedUsd" IS NULL AND j."refundedUsd" IS NULL`);
    await local(
      `UPDATE "RenderJob" SET "submissionSettings"=NULL,"requestHash"=NULL,"sourceAssetId"=NULL,"outputAssetId"=NULL WHERE "workspaceId"=$1`,
    );
    await local(
      `DELETE FROM "Project" p WHERE "workspaceId"=$1 AND NOT EXISTS(SELECT FROM "RenderJob" j WHERE j."projectId"=p.id)`,
    );
    await local(
      `UPDATE "Project" SET name='Erased project',description=NULL,"creationKey"=NULL,"deletedAt"=COALESCE("deletedAt",now()) WHERE "workspaceId"=$1`,
    );
    await q(
      `UPDATE "AuditEvent" SET "actorId"=NULL,metadata=NULL WHERE "actorId"=$1 AND action<>'ACCOUNT_DELETION_REQUESTED'`,
    );
    const {
      rows: [retained],
    } = await query(
      `SELECT EXISTS(SELECT FROM "BillingAgreement" WHERE "userId"=$1)
      OR EXISTS(SELECT FROM "TestRenderAttempt" WHERE "userId"=$1)
      OR EXISTS(SELECT FROM "Project" WHERE "workspaceId"=$2)
      OR EXISTS(SELECT FROM "EditorialReview" WHERE "reviewerId"=$1)
      OR EXISTS(SELECT FROM "ConsentGrant" WHERE "userId"=$1) AS needed`,
      [userId, w],
    );
    if (retained.needed) {
      await local(
        `DELETE FROM "AuditEvent" WHERE "workspaceId"=$1 AND action<>'ACCOUNT_DELETION_REQUESTED'`,
      );
      await local(`UPDATE "Workspace" SET name='Erased workspace' WHERE id=$1`);
      await query(
        `UPDATE "User" SET email=$2,name='Erased account',image=NULL,"emailVerified"=false,bio=NULL,
          "profilePhotoId"=NULL,"profileCoverId"=NULL,"preferredLocale"=NULL,"preferredTheme"=NULL,
          "updatesReadAt"=NULL,"showRenderUpdates"=false,"showCreditUpdates"=false,"guidanceDismissed"=false WHERE id=$1`,
        [userId, randomUUID() + "@erased.invalid"],
      );
      await query(
        `INSERT INTO "AuditEvent"(id,"workspaceId",action,"targetType","targetId") VALUES($1,$2,'ACCOUNT_ERASURE_COMPLETED_WITH_RETENTION','User',$3)`,
        [randomUUID(), w, userId],
      );
    } else {
      await local('DELETE FROM "AuditEvent" WHERE "workspaceId"=$1');
      await local('DELETE FROM "Workspace" WHERE id=$1');
      await q('DELETE FROM "User" WHERE id=$1');
    }
    await query("COMMIT");
    return {
      state: retained.needed ? "ERASED_WITH_RETENTION" : "ERASED",
      deletedObjects: keys.length,
    };
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
}
