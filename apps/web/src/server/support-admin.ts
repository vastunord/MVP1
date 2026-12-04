import "server-only";
import {createHash} from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { pranaActivityPrefix } from "./prana-activity";
import { pranaSupportPrefix, supportOperator } from "@/lib/support";
import { requestContext } from "./request-auth";
import { intakeReply } from "./intake";

export async function adminContext(request: Request, mutation = false) {
  const ctx = await requestContext(request, mutation);
  if (ctx.response) return { response: intakeReply("unavailable", ctx.response.status) } as const;
  const fingerprint=process.env.SUPPORT_PRIMARY_OPERATOR_SHA256?.trim();
  const primary=Boolean(fingerprint && /^[a-f0-9]{64}$/.test(fingerprint) &&
    createHash("sha256").update(ctx.userId,"utf8").digest("hex")===fingerprint);
  if (!primary && !supportOperator(ctx.userId, process.env.SUPPORT_OPERATOR_USER_IDS)) {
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

export const reportGroups = ["operations","enquiries","newsletter","prana","activity"] as const;
export type ReportGroup = typeof reportGroups[number];
export async function reportCounts(tx: Prisma.TransactionClient, section: ReportGroup): Promise<Record<string,number>> {
  const since = new Date(Date.now()-30*86400000);
  if (section === "operations") return operationsSummary(tx);
  if (section === "newsletter") {
    if (process.env.NEWSLETTER_ENABLED !== "true") return {};
    const [pending, confirmed, withdrawn] = await Promise.all([
      tx.newsletterSubscriber.count({where:{confirmedAt:null,unsubscribedAt:null}}),
      tx.newsletterSubscriber.count({where:{confirmedAt:{not:null},unsubscribedAt:null}}),
      tx.newsletterSubscriber.count({where:{unsubscribedAt:{not:null}}}),
    ]);
    return {pending,confirmed,withdrawn};
  }
  if (section === "prana") {
    const voluntarilyShared = await tx.supportRequest.count({where:{message:{startsWith:pranaSupportPrefix},createdAt:{gte:since}}});
    const [{conversations,turns}]=await tx.$queryRaw<{conversations:number;turns:number}[]>`
      SELECT count(*)::int AS conversations,coalesce(sum(value::int),0)::int AS turns FROM "Verification"
      WHERE starts_with(id,${pranaActivityPrefix}) AND "expiresAt">now()`;
    return {conversations,turns,voluntarilyShared30d:voluntarilyShared};
  }
  if (section === "enquiries") {
    const topics = await tx.supportRequest.groupBy({by:["topic"],where:{createdAt:{gte:since}},_count:{_all:true}});
    return Object.fromEntries(topics.map(row=>[row.topic,row._count._all]));
  }
  const [newAccounts, renders, popular, guest] = await Promise.all([
    tx.user.count({where:{createdAt:{gte:since}}}), tx.renderJob.count({where:{createdAt:{gte:since}}}),
    tx.renderJob.groupBy({by:["toolId"],where:{createdAt:{gte:since}},_count:{_all:true},orderBy:{_count:{toolId:"desc"}},take:17}),
    tx.$queryRaw<Array<{guestJobs30d:number;guestEmailDeliveries30d:number}>>`SELECT count(*)::int AS "guestJobs30d",
      count(g."deliveredAt")::int AS "guestEmailDeliveries30d" FROM "GuestStudioAttempt" g JOIN "RenderJob" j ON j.id=g."jobId" WHERE j."createdAt">=${since}`,
  ]);
  return {newAccounts30d:newAccounts, renderJobs30d:renders, ...guest[0], ...Object.fromEntries(popular.map(r=>["tool."+r.toolId,r._count._all]))};
}
