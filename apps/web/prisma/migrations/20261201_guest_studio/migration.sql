-- Anonymous Studio workspaces have no personal owner, membership or Better Auth identity.
CREATE TABLE "GuestStudioSession" (
  "keyHash" TEXT PRIMARY KEY CHECK ("keyHash" ~ '^[a-f0-9]{64}$'),
  "workspaceId" TEXT NOT NULL UNIQUE REFERENCES "Workspace"(id),
  "projectId" TEXT NOT NULL UNIQUE REFERENCES "Project"(id),
  "expiresAt" TIMESTAMPTZ NOT NULL
);
CREATE TABLE "GuestStudioAttempt" (
  "jobId" TEXT PRIMARY KEY REFERENCES "RenderJob"(id),
  "sessionHash" TEXT NOT NULL REFERENCES "GuestStudioSession"("keyHash"),
  "ipHash" TEXT NOT NULL CHECK ("ipHash" ~ '^[a-f0-9]{64}$'),
  "emailHash" TEXT CHECK ("emailHash" ~ '^[a-f0-9]{64}$'),
  "receiptHash" TEXT UNIQUE CHECK ("receiptHash" ~ '^[a-f0-9]{64}$'),
  "receiptExpiresAt" TIMESTAMPTZ,
  "supportCopy" BOOLEAN,
  "deliveredAt" TIMESTAMPTZ
);
CREATE INDEX "GuestStudioAttempt_ip" ON "GuestStudioAttempt" ("ipHash");
CREATE INDEX "GuestStudioAttempt_email" ON "GuestStudioAttempt" ("emailHash");
CREATE INDEX "GuestStudioAttempt_session" ON "GuestStudioAttempt" ("sessionHash");
