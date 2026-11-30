import type { PrismaClient } from "@/generated/prisma/client";

export const identityFields = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  deletionRequestedAt: true,
  createdAt: true,
  bio: true,
  profilePhotoId: true,
  profileCoverId: true,
  updatesReadAt: true,
  preferredLocale: true,
  preferredTheme: true,
  showRenderUpdates: true,
  showCreditUpdates: true,
  guidanceDismissed: true,
  accounts: { select: { providerId: true } },
  billingAgreements: {
    orderBy: { createdAt: "desc" },
    take: 1,
    select: {
      provider: true,
      state: true,
      charges: {
        orderBy: { periodStart: "desc" },
        take: 1,
        select: {
          state: true,
          amount: true,
          capturedAmount: true,
          refundedAmount: true,
          periodEnd: true,
          periodStart: true,
        },
      },
    },
  },
} as const;

export async function personalWorkspace(
  db: Pick<PrismaClient, "workspace">,
  userId: string,
) {
  const project = { archivedAt: null, deletedAt: null };
  return db.workspace.findUnique({
    where: { personalOwnerId: userId },
    select: {
      name: true,
      projects: {
        where: project,
        orderBy: { updatedAt: "desc" },
        take: 30,
        select: {
          id: true,
          name: true,
          updatedAt: true,
          assets: {
            where: { ownerId: userId, state: "VALIDATED" },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              id: true,
              versions: {
                orderBy: { version: "desc" },
                take: 1,
                select: { version: true },
              },
            },
          },
        },
      },
      jobs: {
        where: { project },
        orderBy: { updatedAt: "desc" },
        take: 50,
        select: {
          id: true,
          toolId: true,
          projectId: true,
          state: true,
          updatedAt: true,
          outputAssetId: true,
          project: { select: { name: true } },
        },
      },
      assets: {
        where: { ownerId: userId, state: "VALIDATED", project },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          projectId: true,
          createdAt: true,
          mimeType: true,
          project: { select: { name: true } },
        },
      },
    },
  });
}

// Engineering attempts consume their original slot even after a failed or refunded job.
// Report the smaller of the personal and shared limits without exposing other accounts.
export async function personalAllowance(
  db: Pick<PrismaClient, "$queryRaw">,
  userId: string,
) {
  const tests = await db.$queryRaw<
    {
      allocated: number;
      used: number;
      held: number;
      available: number;
      expires: Date;
      active: boolean;
    }[]
  >`SELECT least(t."maxAttempts",t."maxMicrousd"/c."perAttemptMicrousd",c."maxAttempts",c."maxMicrousd"/c."perAttemptMicrousd") AS allocated,
    own.used,own.held,c."expiresAt" AS expires,
    (c.active AND now() BETWEEN c."startsAt" AND c."expiresAt") AS active,
    CASE WHEN c.active AND c."startsAt"<=now() AND c."expiresAt">now() THEN
      greatest(0,least(t."maxAttempts"-own.n,c."maxAttempts"-total.n,
      (t."maxMicrousd"-own.cost)/c."perAttemptMicrousd",(c."maxMicrousd"-total.cost)/c."perAttemptMicrousd"))::int ELSE 0 END AS available
    FROM "TestRenderTester" t JOIN "TestRenderCampaign" c ON c.id=t."campaignId"
    CROSS JOIN LATERAL (SELECT count(*)::int n, coalesce(sum(a."reservedMicrousd"),0) cost,
      count(*) FILTER(WHERE a.state IN ('SETTLED','REFUNDED'))::int used,count(*) FILTER(WHERE a.state IN ('RESERVED','UNCERTAIN'))::int held
      FROM "TestRenderAttempt" a WHERE a."campaignId"=c.id AND a."userId"=t."userId") own
    CROSS JOIN LATERAL (SELECT count(*)::int n,coalesce(sum(a."reservedMicrousd"),0) cost FROM "TestRenderAttempt" a WHERE a."campaignId"=c.id) total
    WHERE t."userId"=${userId} AND c.id='mnml-674349-release-acceptance' AND c."perAttemptMicrousd"=99000`;
  const [paid] = await db.$queryRaw<
    { allocated: number; used: number; held: number; available: number }[]
  >`
    SELECT coalesce(sum(c."includedUnits"),0)::int allocated,coalesce(sum(p.used),0)::int used,
      coalesce(sum(p.held),0)::int held,coalesce(sum(greatest(0,c."includedUnits"-p.used-p.held)),0)::int available
    FROM "BillingCharge" c JOIN "BillingAgreement" a ON a.id=c."agreementId"
    CROSS JOIN LATERAL (SELECT count(*) FILTER(WHERE u.state='SUCCEEDED')::int used,
      count(*) FILTER(WHERE u.state IN ('QUEUED','RUNNING'))::int held FROM "AccountRenderUsage" u
      WHERE u."chargeId"=c.id AND u."userId"=a."userId") p
    WHERE a."userId"=${userId} AND c.state='PAID' AND c."capturedAmount"=c.amount AND c."refundedAmount"=0
      AND c."periodStart"<=now() AND now()<c."periodEnd"`;
  return { test: tests.at(0) ?? null, paid };
}

type UsageRow = {
  jobId: string;
  projectId: string;
  toolId: string;
  source: string;
  state: string;
  createdAt: Date;
  settlement: string | null;
};

export async function jobUsage(db: Pick<PrismaClient, "$queryRaw">, userId: string, jobId: string) {
  const rows = await db.$queryRaw<UsageRow[]>`
    SELECT u."jobId",u."projectId",u."toolId",
      CASE WHEN s."jobId" IS NOT NULL THEN 'NONCOMMERCIAL' ELSE u.source END AS source,
      u.state::text,u."createdAt",COALESCE(s.state,u."campaignSettlement"::text) AS settlement
    FROM "AccountRenderUsage" u LEFT JOIN "RetailSupplierAttempt" s ON s."jobId"=u."jobId"
      AND u.source='HISTORICAL' AND starts_with(s."budgetId",'noncommercial-')
    WHERE u."userId"=${userId} AND u."jobId"=${jobId} AND (u.source IN ('ACCEPTANCE','PAID') OR s."jobId" IS NOT NULL)
    LIMIT 1`;
  return rows[0] ?? null;
}

export async function usageHistory(
  db: Pick<PrismaClient, "$queryRaw">,
  userId: string,
  days: number,
  page: number,
) {
  const range = Math.max(1, Math.min(90, days));
  // createdAt is a UTC timestamp without time zone, displayed and grouped in Oslo.
  const points = await db.$queryRaw<
    { day: string; used: number; held: number }[]
  >`
    WITH activity AS (SELECT ((u."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Oslo')::date AS day,
      CASE WHEN source='ACCEPTANCE' THEN "campaignSettlement" IN ('SETTLED','REFUNDED') ELSE state='SUCCEEDED' END AS used,
      CASE WHEN source='ACCEPTANCE' THEN "campaignSettlement" IN ('RESERVED','UNCERTAIN') ELSE state IN ('QUEUED','RUNNING') END AS held
      FROM "AccountRenderUsage" u WHERE "userId"=${userId} AND source IN ('ACCEPTANCE','PAID'))
    SELECT day::text, count(*) FILTER(WHERE used)::int AS used, count(*) FILTER(WHERE held)::int AS held FROM activity
    WHERE day BETWEEN (now() AT TIME ZONE 'Europe/Oslo')::date-(${range}::int-1) AND (now() AT TIME ZONE 'Europe/Oslo')::date
    GROUP BY day ORDER BY day`;
  const rows = await db.$queryRaw<UsageRow[]>`
    SELECT u."jobId",u."projectId",u."toolId",
      CASE WHEN s."jobId" IS NOT NULL THEN 'NONCOMMERCIAL' ELSE u.source END AS source,
      u.state::text,u."createdAt",COALESCE(s.state,u."campaignSettlement"::text) AS settlement
    FROM "AccountRenderUsage" u LEFT JOIN "RetailSupplierAttempt" s ON s."jobId"=u."jobId"
      AND u.source='HISTORICAL' AND starts_with(s."budgetId",'noncommercial-')
    WHERE u."userId"=${userId} AND (u.source IN ('ACCEPTANCE','PAID') OR s."jobId" IS NOT NULL)
    AND u."createdAt">=((((now() AT TIME ZONE 'Europe/Oslo')::date-(${range}::int-1))::timestamp AT TIME ZONE 'Europe/Oslo') AT TIME ZONE 'UTC')
    ORDER BY u."createdAt" DESC,u."jobId" DESC LIMIT 21 OFFSET ${page * 20}`;
  return { points, rows: rows.slice(0, 20), more: rows.length > 20 };
}
