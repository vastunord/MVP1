-- Each private project image already has a single owner.
ALTER TABLE "Asset" ADD COLUMN "isFavorite" boolean NOT NULL DEFAULT false;
