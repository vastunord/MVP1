import { CONSENT_VERSION } from "@/lib/visitor-preferences";
import { isReceiptId } from "@/lib/support";
import { createDatabase } from "@/server/db";
import { IntakeLimited, intakeBody, intakeQuota, intakeReply } from "@/server/intake";
import { saveChoiceReceipt } from "@/server/support-store";

export async function POST(request: Request) {
  const body = await intakeBody(request);
  if (body instanceof Response) return body;
  const { id, version, statistics, marketing, decidedAt } = body;
  const choiceTime = typeof decidedAt === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(decidedAt) ? Date.parse(decidedAt) : NaN;
  if (!Number.isFinite(choiceTime) || choiceTime > Date.now() + 300000) return intakeReply("invalid", 400);
  if (!isReceiptId(id) || version !== CONSENT_VERSION || typeof statistics !== "boolean" || typeof marketing !== "boolean")
    return intakeReply("invalid", 400);
  let db: ReturnType<typeof createDatabase> | undefined;
  try {
    db = createDatabase();
    const code = await db.$transaction(async tx => {
      await intakeQuota(tx, request, "privacy");
      return saveChoiceReceipt(tx, { id, policyVersion: version, statistics, marketing, recordedAt: new Date(choiceTime) });
    });
    return intakeReply(code < 300 ? "recorded" : "conflict", code);
  } catch (error) { return error instanceof IntakeLimited ? intakeReply("limited", 429) : intakeReply("unavailable", 503); }
  finally { await db?.$disconnect(); }
}
