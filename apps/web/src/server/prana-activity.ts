import { createHmac } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";

export const pranaActivityPrefix = "vn:prana:activity:";

export async function recordPranaActivity(db: Pick<Prisma.TransactionClient,"$executeRaw">,
  conversationId: string, secret:string, locale:string) {
  const hash=createHmac("sha256",secret).update("prana-activity:"+conversationId).digest("hex");
  const id=pranaActivityPrefix+hash;
  // Keep usage metadata only. A report row cannot reproduce a conversation.
  await db.$executeRaw`
    INSERT INTO "Verification"(id,identifier,value,"expiresAt","createdAt","updatedAt")
    VALUES(${id},${locale},'1',NOW()+interval '30 days',NOW(),NOW())
    ON CONFLICT(id) DO UPDATE SET value=CASE WHEN "Verification"."expiresAt">NOW()
      THEN ("Verification".value::int+1)::text ELSE '1' END,
      "createdAt"=CASE WHEN "Verification"."expiresAt">NOW() THEN "Verification"."createdAt" ELSE NOW() END,
      "expiresAt"=NOW()+interval '30 days',"updatedAt"=NOW()`;
}
