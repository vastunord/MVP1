import "server-only";
import { resultExpiry } from "./private-result-expiry.ts";
import { withdrawDeletedAsset } from "./asset-consent.ts";
import { profileDraftId } from "./profile-media.ts";
import { correctedRenderKey, isRenderMasterKey } from "../lib/render-output-policy.ts";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Actor, MediaRepository } from "./media";

export function createPrismaMediaRepository(db: PrismaClient): MediaRepository {
  return {
    async canEditProject(actor: Actor, projectId) {
      const project = await db.project.findFirst({
        where: {
          id: projectId,
          workspaceId: actor.workspaceId,
          workspace: {
            memberships: {
              some: { userId: actor.userId, role: { in: ["OWNER", "MEMBER"] } },
            },
          },
        },
        select: { id: true },
      });
      return Boolean(project);
    },
    async findAsset(id) {
      const asset = await db.asset.findUnique({
        where: { id },
        include: { uploadIntent: true, versions: { where: { version: {in:[1,3]} }, select: { version:true,privateObjectKey:true,sha256:true } } },
      });
      if (!asset) return null;
      const master = asset.versions.find(v=>v.version===1)?.privateObjectKey;
      const corrected = asset.versions.find(v=>v.version===3 && v.sha256)?.privateObjectKey;
      return {
        id: asset.id,
        workspaceId: asset.workspaceId,
        ownerId: asset.ownerId,
        origin: asset.origin,
        state: asset.state,
        objectKey: asset.privateObjectKey,
        mimeType: asset.mimeType,
        byteSize: Number(asset.byteSize),
        uploadExpiresAt: asset.uploadIntent?.expiresAt,
        retentionUntil: asset.retentionUntil,
        privateExpiresAt: asset.versions.length ? await resultExpiry(db,id) : null,
        renderMasterKey: master && isRenderMasterKey(master,asset.workspaceId,id) ? master : undefined,
        renderCorrectedKey: corrected===correctedRenderKey(asset.workspaceId,id) ? corrected : undefined,
      };
    },
    async createPending({
      id,
      actor,
      projectId,
      objectKey,
      contentType,
      byteSize,
      expiresAt,
    }) {
      await db.$transaction(async (tx) => {
        const permitted = projectId === null ? await tx.workspace.findFirst({
          where: { id: actor.workspaceId, personalOwnerId: actor.userId }, select: { id: true },
        }) : await tx.project.findFirst({
          where: {
            id: projectId,
            workspaceId: actor.workspaceId,
            workspace: {
              memberships: {
                some: {
                  userId: actor.userId,
                  role: { in: ["OWNER", "MEMBER"] },
                },
              },
            },
          },
          select: { id: true },
        });
        if (!permitted) throw new Error("Private workspace access denied");
        await tx.asset.create({
          data: {
            id,
            workspaceId: actor.workspaceId,
            projectId,
            ownerId: actor.userId,
            origin: "USER",
            state: "PENDING",
            privateObjectKey: objectKey,
            mimeType: contentType,
            byteSize: BigInt(byteSize),
            uploadIntent: { create: { ...(projectId === null ? {id: profileDraftId(id)} : {}), actorId: actor.userId, expiresAt } },
          },
        });
      });
    },
    async markValidated(id, metadata) {
      await db.asset.update({
        where: { id, state: "PENDING" },
        data: {
          state: "VALIDATED",
          mimeType: metadata.contentType,
          byteSize: BigInt(metadata.byteSize),
          uploadIntent: { update: { completedAt: new Date() } },
        },
      });
    },
    async markQuarantined(id) {
      await db.asset.updateMany({
        where: { id, state: { in: ["PENDING", "VALIDATED"] } },
        data: { state: "QUARANTINED" },
      });
    },
    async markDeleted(id) {
      await db.$transaction(async (tx) => {
        await tx.asset.update({
          where: { id, state: "VALIDATED" },
          data: { state: "DELETED" },
        });
        await tx.user.updateMany({ where: { profilePhotoId: id }, data: { profilePhotoId: null } });
        await tx.user.updateMany({ where: { profileCoverId: id }, data: { profileCoverId: null } });
        await withdrawDeletedAsset(tx, id);
      });
    },
    async discardPending(id) {
      await db.$transaction(async (tx) => {
        const asset = await tx.asset.findFirst({
          where: { id, state: { in: ["PENDING", "QUARANTINED"] } },
          select: { id: true },
        });
        if (!asset) return;
        await tx.uploadIntent.deleteMany({ where: { assetId: id } });
        await tx.asset.deleteMany({
          where: { id, state: { in: ["PENDING", "QUARANTINED"] } },
        });
      });
    },
  };
}
