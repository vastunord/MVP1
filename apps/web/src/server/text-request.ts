import { randomUUID } from "node:crypto";
import { createDatabase } from "./db";
import { recordPranaActivity } from "./prana-activity";
import { isReceiptId } from "../lib/support";
import { getSessionCookie } from "better-auth/cookies";
import { isProduction, isTrustedMutationOrigin } from "./auth-readiness";
import { requestBody, requestContext } from "./request-auth";
import { BlobQuotaChanged, reserveConsultation } from "./prana-quota";
import { visitorQuotaStore } from "./prana-quota-blob";
import {
  askPrana,
  GroqLimitReached,
  obviousMisuse,
  pranaRedirect,
  pranaSettings,
  validQuestion,
} from "./prana";
import { guides } from "../components/workspace-experience-data";
import { parsePranaHistory } from "../lib/prana-conversation";
import { marketingResources } from "../lib/marketing-resources";
import { publicHref } from "../lib/i18n";
import { enquiryImproveVersion, renderConsentVersion } from "../lib/render-processing-consent";

function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function answerTextRequest(
  request: Request,
  mode: "consult" | "improve",
) {
  const settings = pranaSettings(process.env);
  if (!settings) return reply({ status: "unavailable" }, 503);
  if (!isTrustedMutationOrigin(request.headers.get("origin"), settings.origin))
    return reply({ status: "forbidden" }, 403);
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    return reply({ status: "invalid" }, 415);
  let body;
  try {
    body = await requestBody(request);
  } catch {
    return reply({ status: "invalid" }, 400);
  }
  const { question, language } = body;
  const history = parsePranaHistory(body.history);
  if (
    !history ||
    (mode === "improve" && history.length > 0) ||
    !validQuestion(
      question,
      mode === "improve" ? 4000 : 600,
      history.length ? 1 : 3,
    ) ||
    (language !== "en" && language !== "nb-NO")
  )
    return reply({ status: "invalid" }, 400);
  if (mode === "improve") {
    const permission=body.purpose==="enquiry" ? enquiryImproveVersion : renderConsentVersion;
    if (body.permission!==permission || Object.keys(body).some(key=>!["question","language","purpose","permission"].includes(key)))
      return reply({status:"permission_required"},403);
  }
  let stage = "identity";
  try {
    const production = isProduction();
    let userId: string | undefined;
    if (production && getSessionCookie(request.headers)) {
      const context = await requestContext(request);
      if (context.response) return context.response;
      userId = context.userId;
      await context.db.$disconnect();
    }
    const abuse = obviousMisuse(question);
    stage = "quota";
    if (production && !abuse) {
      const client =
        request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
        "shared";
      if (
        !(await reserveConsultation(
          visitorQuotaStore(),
          client,
          process.env.BETTER_AUTH_SECRET ?? "",
          Date.now(),
          userId,
        ))
      )
        return reply({ status: "limited", reason: "consultation_allowance" }, 429);
    }
    stage = "inference";
    const result = abuse
      ? pranaRedirect("abuse", language)
      : await askPrana({
          question: question.trim(),
          language,
          key: settings.key,
          history,
          signal: request.signal,
          mode: mode === "improve" ? "improve" : undefined,
          enquiry: mode === "improve" && body.purpose === "enquiry",
          notes:
            mode === "consult"
              ? guides
                  .map((guide) => guide.body[language === "en" ? 1 : 0])
                  .join("\n")
              : undefined,
        });
    if (production && mode==="consult" && !abuse) {
      const id=isReceiptId(body.conversationId) ? body.conversationId : randomUUID();
      try {
        const db=createDatabase();
        try { await recordPranaActivity(db,id,process.env.BETTER_AUTH_SECRET ?? "",language); }
        finally { await db.$disconnect(); }
      } catch { console.warn("prana_activity_unavailable"); }
    }
    // Only the published notes included in this consultation can appear as further reading.
    const guideId = /light|daylight|lamp|lys/i.test(question) ? "light"
      : /material|timber|textil|tekstil|finish|overflate/i.test(question) ? "material" : undefined;
    const note = guides.find(guide => guide.id === guideId);
    const article = mode === "consult" && result.kind === "home" && note
      ? marketingResources(language).articles.find(item => item.body === note.body[language === "en" ? 1 : 0])
      : undefined;
    return reply(
      article ? {...result, reading: {title: article.name, href: publicHref("/resources/" + article.id, language)}} : result,
      mode === "improve" && result.kind !== "home" ? 422 : 200,
    );
  } catch (error) {
    if (error instanceof BlobQuotaChanged) return reply({status:"unavailable",reason:"quota_store_busy"},503);
    if (!(error instanceof GroqLimitReached)) console.warn("prana_request_unavailable", {stage, reason: error instanceof Error && ["Invalid response","Incomplete response","Consultation unavailable","Invalid provider response"].includes(error.message) ? error.message : "request_failed"});
    return error instanceof GroqLimitReached
      ? reply({ status: "limited", reason: "provider_capacity" }, 429)
      : reply({ status: "unavailable" }, 503);
  }
}
