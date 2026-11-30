import { contactPolicy, parseSupport } from "@/lib/support";
import { createDatabase } from "@/server/db";
import { intakeBody, intakeQuota, intakeReply } from "@/server/intake";
import { sendTransactionalEmail } from "@/server/resend-delivery";
import { saveEnquiry } from "@/server/support-store";

export async function POST(request: Request) {
  const body = await intakeBody(request);
  if (body instanceof Response) return body;
  const data = parseSupport(body);
  if (!data || body.website) return intakeReply("invalid", 400);
  let db: ReturnType<typeof createDatabase> | undefined;
  try {
    db = createDatabase();
    const status = await db.$transaction(async tx => {
      if (!await intakeQuota(tx, request, "contact")) return "limited";
      return saveEnquiry(tx, data);
    });
    if (status === "limited") return intakeReply("limited", 429);
    if (status === "conflict") return intakeReply("conflict", 409);
    const recipient = process.env.SUPPORT_NOTIFICATION_EMAIL?.trim();
    if (status === "created" && recipient && recipient.length <= 254 && /^[\w.!#$%&'*+/=?^`{|}~-]+@[\w-]+(?:\.[\w-]+)+$/.test(recipient)) {
      try {
        await sendTransactionalEmail(recipient, "Vastu Nord · " + data.topic,
          [data.name, data.email, data.phone, data.message, data.id, contactPolicy].filter(Boolean).join("\n\n"));
        await db.supportRequest.update({ where: { id: data.id }, data: { notifiedAt: new Date() } });
      } catch { /* The enquiry is durable in the support inbox even when email delivery is uncertain. */ }
    }
    return intakeReply("received", 201);
  } catch { return intakeReply("unavailable", 503); }
  finally { await db?.$disconnect(); }
}
