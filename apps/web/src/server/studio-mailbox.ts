import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { guestIdentity, guestToken, tokenHash, validGuestToken } from "./guest-studio.ts";

type Tx = Prisma.TransactionClient;
const namespace = "vn:studio-mail:";
const challenge = namespace + "challenge:";
const verified = namespace + "session:";
const otpMinutes = 10;
export const mailboxSessionSeconds = 86400;
export const mailboxCookie = "__Host-vn-studio-mail";
export const challengeCookie = "__Host-vn-studio-code";

function proof(secret: string, token: string, code: string) {
  return createHmac("sha256", secret).update("studio-mailbox-otp:" + token + ":" + code).digest("hex");
}

export async function issueStudioCode(tx: Tx, email: string, network: string, secret: string) {
  const emailHash = guestIdentity("email", email, secret);
  const networkHash = createHmac("sha256", secret).update("studio-mail-network:" + network).digest("hex");
  await tx.$executeRaw`DELETE FROM "Verification" WHERE id IN (
    SELECT id FROM "Verification" WHERE id LIKE 'vn:studio-mail:%' AND "expiresAt" <= NOW()
    ORDER BY "expiresAt" LIMIT 100 FOR UPDATE SKIP LOCKED)`;
  // These counters retain their expiry across concurrent sends and provider failures.
  for (const [scope, limit, seconds] of [
    ["global", 100, 3600], ["network:" + networkHash, 12, 3600], ["email:" + emailHash, 5, 3600],
    ["cooldown:" + emailHash, 1, 60],
  ] as const) {
    const key = namespace + "limit:" + scope;
    const written = await tx.$executeRaw`INSERT INTO "Verification"
      (id,identifier,value,"expiresAt","createdAt","updatedAt") VALUES
      (${key},${key},'1',NOW() + make_interval(secs => ${seconds}::int),NOW(),NOW())
      ON CONFLICT (id) DO UPDATE SET
        value=CASE WHEN "Verification"."expiresAt"<=NOW() THEN '1' ELSE ("Verification".value::int+1)::text END,
        "expiresAt"=CASE WHEN "Verification"."expiresAt"<=NOW() THEN EXCLUDED."expiresAt" ELSE "Verification"."expiresAt" END,
        "updatedAt"=NOW() WHERE "Verification"."expiresAt"<=NOW() OR "Verification".value::int<${limit}`;
    if (!written) throw new MailboxLimited();
  }
  const token = guestToken();
  const code = randomInt(100_000_000).toString().padStart(8, "0");
  const id = challenge + tokenHash(token);
  const value = JSON.stringify({ emailHash, proof: proof(secret, token, code), attempts: 5 });
  await tx.$executeRaw`INSERT INTO "Verification" (id,identifier,value,"expiresAt","createdAt","updatedAt")
    VALUES (${id},${id},${value},NOW()+make_interval(mins => ${otpMinutes}::int),NOW(),NOW())`;
  return { token, code };
}

export class MailboxLimited extends Error {}

export async function confirmStudioCode(tx: Tx, token: unknown, code: unknown, secret: string) {
  if (!validGuestToken(token) || typeof code !== "string" || !/^\d{8}$/.test(code) || secret.length < 32) return null;
  const id = challenge + tokenHash(token);
  const [row] = await tx.$queryRaw<{value:string}[]>`SELECT value FROM "Verification"
    WHERE id=${id} AND "expiresAt">clock_timestamp() FOR UPDATE`;
  if (!row) return null;
  const record = JSON.parse(row.value) as {emailHash:string;proof:string;attempts:number};
  if (!timingSafeEqual(Buffer.from(proof(secret, token, code)), Buffer.from(record.proof))) {
    if (record.attempts > 1) {
      record.attempts--;
      await tx.verification.update({where:{id},data:{value:JSON.stringify(record)}});
    } else await tx.verification.delete({where:{id}});
    return null;
  }
  const consumed = await tx.$executeRaw`DELETE FROM "Verification" WHERE id=${id} AND "expiresAt">clock_timestamp()`;
  if (!consumed) return null;
  const session = guestToken();
  const sessionId = verified + tokenHash(session);
  await tx.$executeRaw`INSERT INTO "Verification" (id,identifier,value,"expiresAt","createdAt","updatedAt")
    VALUES (${sessionId},${sessionId},${record.emailHash},NOW()+make_interval(secs => ${mailboxSessionSeconds}::int),NOW(),NOW())`;
  return session;
}

export async function studioMailbox(db: Pick<PrismaClient, "$queryRaw">, token: unknown) {
  if (!validGuestToken(token)) return null;
  const [row] = await db.$queryRaw<{value:string}[]>`SELECT value FROM "Verification"
    WHERE id=${verified + tokenHash(token)} AND "expiresAt">NOW()`;
  return row?.value ?? null;
}
