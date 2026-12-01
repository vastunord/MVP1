import { contactPolicy, parseSupport } from "@/lib/support";
import { createDatabase } from "@/server/db";
import { IntakeLimited, intakeBody, intakeQuota, intakeReply } from "@/server/intake";
import { sendTransactionalEmail } from "@/server/resend-delivery";
import { saveEnquiry } from "@/server/support-store";
import { notificationInbox } from "@/server/mail-identity";

export async function POST(request: Request) {
  const body = await intakeBody(request);
  if (body instanceof Response) return body;
  const data = parseSupport(body);
  if (!data || body.website) return intakeReply("invalid", 400);
  let db: ReturnType<typeof createDatabase> | undefined;
  try {
    db = createDatabase();
    const status = await db.$transaction(async tx => {
      await intakeQuota(tx, request, "contact");
      return saveEnquiry(tx, data);
    });
    if (status === "conflict") return intakeReply("conflict", 409);
    const recipient = notificationInbox(process.env);
    const pending = recipient && (status === "created" || await db.supportRequest.count({where:{id:data.id,notifiedAt:null,createdAt:{gt:new Date(Date.now()-86400000)}}}));
    if (recipient && pending) {
      try {
        await sendTransactionalEmail(recipient, "Vastu Nord · " + data.topic,
          [data.name, data.email, data.phone, data.message, data.id, contactPolicy].filter(Boolean).join("\n\n"),"support-"+data.id);
        await db.supportRequest.update({ where: { id: data.id }, data: { notifiedAt: new Date() } });
      } catch { /* The enquiry is durable in the support inbox even when email delivery is uncertain. */ }
    }
    return intakeReply("received", 201);
  } catch (error) { return error instanceof IntakeLimited ? intakeReply("limited", 429) : intakeReply("unavailable", 503); }
  finally { await db?.$disconnect(); }
}
