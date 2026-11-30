BEGIN;

CREATE TABLE "SupportRequest" (
  "id" UUID PRIMARY KEY,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT,
  "topic" TEXT NOT NULL CHECK ("topic" IN ('support','sales','partnership','feedback','watermark')),
  "message" TEXT NOT NULL,
  "locale" TEXT NOT NULL CHECK ("locale" IN ('nb-NO','en')),
  "policyVersion" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notifiedAt" TIMESTAMPTZ(3),
  "resolvedAt" TIMESTAMPTZ(3),
  "resolvedBy" TEXT
);
CREATE INDEX "SupportRequest_createdAt_idx" ON "SupportRequest" ("createdAt");

CREATE TABLE "PrivacyReceipt" (
  "id" UUID PRIMARY KEY,
  "policyVersion" INTEGER NOT NULL,
  "statistics" BOOLEAN NOT NULL,
  "marketing" BOOLEAN NOT NULL,
  "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "PrivacyReceipt_recordedAt_idx" ON "PrivacyReceipt" ("recordedAt");
COMMIT;
