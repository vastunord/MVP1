-- Live merchant records only. Existing jobs, provider budgets and user data are untouched.
CREATE TABLE "BillingAgreement" (
  id TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"(id),
  provider TEXT NOT NULL CHECK (provider IN ('vipps','stripe')),
  "merchantId" TEXT NOT NULL,
  "planSnapshot" JSONB NOT NULL,
  state TEXT NOT NULL DEFAULT 'PENDING' CHECK (state IN ('PENDING','ACTIVE','STOPPED','EXPIRED','PAST_DUE')),
  "checkoutId" TEXT,
  "agreementRef" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (provider,"merchantId","agreementRef")
);
CREATE UNIQUE INDEX "BillingAgreement_one_open" ON "BillingAgreement" ("userId") WHERE state IN ('PENDING','ACTIVE','PAST_DUE');
CREATE TABLE "BillingCharge" (
  id TEXT PRIMARY KEY,
  "agreementId" TEXT NOT NULL REFERENCES "BillingAgreement"(id),
  "providerRef" TEXT,
  amount INTEGER NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL CHECK (currency='NOK'),
  "periodStart" TIMESTAMPTZ(3) NOT NULL,
  "periodEnd" TIMESTAMPTZ(3) NOT NULL,
  "includedUnits" INTEGER NOT NULL CHECK ("includedUnits">0),
  state TEXT NOT NULL DEFAULT 'PENDING' CHECK (state IN ('PENDING','FAILED','PAID','REFUNDED','PARTIAL_REFUND')),
  "capturedAmount" INTEGER NOT NULL DEFAULT 0,
  "refundedAmount" INTEGER NOT NULL DEFAULT 0,
  CHECK ("periodStart"<"periodEnd" AND "refundedAmount" BETWEEN 0 AND "capturedAmount" AND "capturedAmount" BETWEEN 0 AND amount),
  UNIQUE ("agreementId","providerRef"),
  UNIQUE ("agreementId","periodStart")
);
CREATE TABLE "BillingWebhook" (
  provider TEXT NOT NULL,
  "merchantId" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "processedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (provider,"merchantId","eventId")
);
CREATE TABLE "PaidRenderReservation" (
  "jobId" TEXT PRIMARY KEY REFERENCES "RenderJob"(id),
  "chargeId" TEXT NOT NULL REFERENCES "BillingCharge"(id),
  model TEXT NOT NULL CHECK (model='v4.5-fast'),
  "reservedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "PaidRenderReservation_charge" ON "PaidRenderReservation" ("chargeId");
-- One row per owned job. Reopening, downloads, polling and output storage retries cannot add usage.
CREATE VIEW "AccountRenderUsage" WITH (security_invoker=true) AS
SELECT j.id AS "jobId", w."personalOwnerId" AS "userId", j."projectId", j."toolId",
       COALESCE(p.model,c.model) AS model, j.state, j."createdAt",
       j."chargedUsd", j."refundedUsd", a.state AS "campaignSettlement",
       a."reservedMicrousd", p."chargeId",
       CASE WHEN p."jobId" IS NOT NULL THEN 'PAID' WHEN a.id IS NOT NULL THEN 'ACCEPTANCE' ELSE 'HISTORICAL' END AS source
FROM "RenderJob" j JOIN "Workspace" w ON w.id=j."workspaceId"
LEFT JOIN "PaidRenderReservation" p ON p."jobId"=j.id
LEFT JOIN "TestRenderAttempt" a ON a.id=j.id
LEFT JOIN "TestRenderCampaign" c ON c.id=a."campaignId";
