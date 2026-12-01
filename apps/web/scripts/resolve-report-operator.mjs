import { createHash } from "node:crypto";

// Protected selection names prevent arbitrary email/ID lookups in release logs.
const candidates={
  contact:"2c2ce174c321cb3aa1ceaa5aad195b20808df2624310f24726ec5c88b0f045f4",
  operator:"bcb672a575f825c6890654bd5060c9c973df6ae5c6258dbcda2d157d9f0c0972",
};
export async function resolveReportOperator(db, selection) {
  if(!Object.hasOwn(candidates,selection)) throw Error("Unrecognized report operator selection");
  const {rows}=await db.query(`SELECT u.id FROM "User" u
    WHERE encode(sha256(convert_to(lower(u.email),'UTF8')),'hex')=$1 AND u."emailVerified" AND u."deletionRequestedAt" IS NULL
      AND EXISTS (SELECT FROM "Account" a WHERE a."userId"=u.id AND a."providerId"='credential' AND length(a.password)>0)
      AND EXISTS (SELECT FROM "Workspace" w WHERE w."personalOwnerId"=u.id)
    LIMIT 2`,[candidates[selection]]);
  if(rows.length!==1 || !rows[0].id) throw Error("Verified report operator password account and workspace required");
  return createHash("sha256").update(rows[0].id,"utf8").digest("hex");
}
