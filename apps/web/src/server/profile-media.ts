import type { PrismaClient, Prisma } from "@/generated/prisma/client";

export const profileDraftId = (assetId: string) => "profile-draft-" + assetId;

// UploadIntent has no dependent records. Retain the original actor and timestamps
// while consuming the draft marker as part of the same transaction as the profile save.
export async function commitProfileImages(tx: Prisma.TransactionClient, userId: string, ids: string[]) {
  for (const id of ids) {
    const draft = await tx.uploadIntent.findFirst({
      where: {id: profileDraftId(id), assetId: id, actorId: userId},
    });
    if (!draft) continue;
    // The restricted runtime can insert/delete intents and update completedAt only.
    // Profile serialization and this transaction retain the immutable intake details.
    await tx.uploadIntent.delete({where: {id: draft.id}});
    await tx.uploadIntent.create({data: {...draft, id: "profile-saved-" + id}});
  }
}

// Profile attachment and draft disposal serialize on the same owner record.
export async function lockProfile(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
}

export async function discardProfileImage(
  db: PrismaClient, userId: string, assetId: string, remove: (key: string) => Promise<void>,
) {
  const key = await db.$transaction(async tx => {
    await lockProfile(tx, userId);
    const asset = await tx.asset.findFirst({
      where: {
        id: assetId, ownerId: userId, workspace: {personalOwnerId: userId}, projectId: null,
        origin: "USER", state: {in: ["VALIDATED", "DELETED"]},
        uploadIntent: {is: {id: profileDraftId(assetId), actorId: userId}},
        versions: {none: {}},
        OR: [{retentionUntil: null}, {retentionUntil: {lt: new Date()}}],
      },
      select: {privateObjectKey: true, state: true},
    });
    if (!asset) return null;
    const attached = await tx.user.count({where: {id: userId, OR: [{profilePhotoId: assetId}, {profileCoverId: assetId}]}});
    if (attached) return null;
    const referenced = await tx.renderJob.count({where: {OR: [{sourceAssetId: assetId}, {outputAssetId: assetId}]}});
    if (referenced) return null;
    if (asset.state !== "DELETED") await tx.asset.update({where: {id: assetId}, data: {state: "DELETED"}});
    return asset.privateObjectKey;
  });
  if (key) await remove(key);
}
