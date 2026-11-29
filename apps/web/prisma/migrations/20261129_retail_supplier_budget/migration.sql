-- No opening balance or new supplier allowance is authorized by this schema.
CREATE TABLE "RetailSupplierBudget" (
  id TEXT PRIMARY KEY,
  active BOOLEAN NOT NULL DEFAULT false,
  "startsAt" TIMESTAMPTZ(3) NOT NULL,
  "endsAt" TIMESTAMPTZ(3) NOT NULL,
  "maxAttempts" INTEGER NOT NULL CHECK ("maxAttempts">0),
  "maxMicrousd" BIGINT NOT NULL CHECK ("maxMicrousd">0),
  "maxUnitMicrousd" INTEGER NOT NULL CHECK ("maxUnitMicrousd" BETWEEN 1 AND 99000),
  CHECK ("startsAt"<"endsAt")
);
CREATE TABLE "RetailSupplierAttempt" (
  "jobId" TEXT PRIMARY KEY REFERENCES "RenderJob"(id),
  "budgetId" TEXT NOT NULL REFERENCES "RetailSupplierBudget"(id),
  "reservedMicrousd" INTEGER NOT NULL CHECK ("reservedMicrousd" BETWEEN 1 AND 99000),
  state TEXT NOT NULL DEFAULT 'RESERVED' CHECK (state IN ('RESERVED','UNCERTAIN','SETTLED')),
  "settledMicrousd" INTEGER CHECK ("settledMicrousd" BETWEEN 0 AND "reservedMicrousd"),
  CHECK ((state='SETTLED')=("settledMicrousd" IS NOT NULL))
);
CREATE INDEX "RetailSupplierAttempt_budget" ON "RetailSupplierAttempt" ("budgetId");
ALTER TABLE "BillingAgreement" ADD COLUMN "providerCustomerId" TEXT;
ALTER TABLE "BillingCharge" ADD COLUMN "receiptUrl" TEXT;
