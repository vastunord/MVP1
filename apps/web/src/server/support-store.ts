import type { Prisma } from "@/generated/prisma/client";
import type { parseSupport } from "../lib/support.ts";

export async function saveEnquiry(tx: Prisma.TransactionClient, data: NonNullable<ReturnType<typeof parseSupport>>) {
  const saved = await tx.supportRequest.createMany({ data, skipDuplicates: true });
  if (saved.count) return "created";
  const prior = await tx.supportRequest.findUnique({ where: { id: data.id } });
  return prior && Object.entries(data).every(([key,value]) => prior[key as keyof typeof prior] === value) ? "duplicate" : "conflict";
}

export async function saveChoiceReceipt(tx: Prisma.TransactionClient, data: {
  id: string; policyVersion: number; statistics: boolean; marketing: boolean; recordedAt: Date;
}) {
  const saved = await tx.privacyReceipt.createMany({ data, skipDuplicates: true });
  if (saved.count) return 201;
  return await tx.privacyReceipt.count({ where: data }) ? 200 : 409;
}
