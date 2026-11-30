import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { supportOperator } from "@/lib/support";
import { requestContext } from "./request-auth";
import { intakeReply } from "./intake";

export async function adminContext(request: Request, mutation = false) {
  const ctx = await requestContext(request, mutation);
  if (ctx.response) return { response: intakeReply("unavailable", ctx.response.status) } as const;
  if (!supportOperator(ctx.userId, process.env.SUPPORT_OPERATOR_USER_IDS)) {
    await ctx.db.$disconnect();
    return { response: intakeReply("unavailable", 403) } as const;
  }
  const workspace = await ctx.db.workspace.findUnique({ where: { personalOwnerId: ctx.userId }, select: { id: true } })
    .catch(() => null);
  if (!workspace) {
    await ctx.db.$disconnect();
    return { response: intakeReply("unavailable", 503) } as const;
  }
  return { db: ctx.db, userId: ctx.userId, workspaceId: workspace.id } as const;
}

export function writeSupportAudit(tx: Prisma.TransactionClient, userId: string, workspaceId: string, action: string, targetId: string) {
  return tx.auditEvent.create({ data: { actorId: userId, workspaceId, targetType: "support", action, targetId } });
}

export async function operationsSummary(tx: Prisma.TransactionClient) {
  const [newEnquiries, notificationUnconfirmed, failedRenders, openPermissions, pendingPayments,
    failedPayments, uncertainAttempts, unresolvedRetail] = await Promise.all([
    tx.supportRequest.count({ where: { resolvedAt: null } }),
    tx.supportRequest.count({ where: { resolvedAt: null, notifiedAt: null } }),
    tx.renderJob.count({ where: { state: "FAILED" } }),
    tx.consentGrant.count({ where: { state: "GRANTED" } }),
    tx.billingCharge.count({ where: { state: "PENDING" } }),
    tx.billingCharge.count({ where: { state: "FAILED" } }),
    tx.testRenderAttempt.count({ where: { state: "UNCERTAIN" } }),
    tx.retailSupplierAttempt.count({ where: { state: "UNCERTAIN" } }),
  ]);
  return { newEnquiries, notificationUnconfirmed, failedRenders, openPermissions, pendingPayments, failedPayments, uncertainAttempts, unresolvedRetail };
}
