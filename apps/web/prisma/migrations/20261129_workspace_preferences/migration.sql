ALTER TABLE "User"
  ADD COLUMN "profilePhotoId" text,
  ADD COLUMN "profileCoverId" text,
  ADD COLUMN "updatesReadAt" timestamp(3),
  ADD COLUMN "bio" text CHECK (length("bio") <= 280),
  ADD COLUMN "preferredLocale" text CHECK ("preferredLocale" IN ('nb-NO', 'en')),
  ADD COLUMN "preferredTheme" text CHECK ("preferredTheme" IN ('system', 'light', 'dark')),
  ADD COLUMN "showRenderUpdates" boolean NOT NULL DEFAULT true,
  ADD COLUMN "showCreditUpdates" boolean NOT NULL DEFAULT true,
  ADD COLUMN "guidanceDismissed" boolean NOT NULL DEFAULT false;
