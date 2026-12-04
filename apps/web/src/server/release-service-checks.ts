import { authReadiness } from "./auth-readiness.ts";
import { hasBlobIdentity, readServerConfig } from "./config.ts";
import { productionStore } from "./production-target.ts";
import { pranaSettings } from "./prana.ts";
import { guestActivation } from "./studio-activation.ts";
import { noncommercialBudgetId } from "./retail-render-budget.ts";

import { approvedSender } from "./mail-identity.ts";
import { newsletterSettings } from "./newsletter.ts";
export { approvedSender };

// Labels only. Build/runtime logs never receive provider credentials or URLs.
export function releaseServiceChecks(env: Record<string, string | undefined>) {
  const checks: Record<string, boolean> = {};
  if (env.NEWSLETTER_ENABLED === "true") checks.newsletter = Boolean(newsletterSettings(env));
  if (env.AUTH_ENABLED === "true") {
    checks.authentication = authReadiness(env).ready;
    checks.sender = approvedSender(env.AUTH_EMAIL_FROM);
  }
  if (env.GOOGLE_OAUTH_ENABLED === "true")
    checks.google = checks.authentication === true && authReadiness(env).providers.includes("google");
  if (env.PRANA_ENABLED === "true")
    checks.prana = Boolean(pranaSettings(env)) && env.BLOB_STORE_ID === productionStore &&
      (hasBlobIdentity(env) || Boolean(env.BLOB_READ_WRITE_TOKEN)) && (env.BETTER_AUTH_SECRET?.length ?? 0) >= 32;
  if (env.MEDIA_UPLOADS_ENABLED === "true") {
    try { checks.privateMedia = checks.authentication === true && readServerConfig(env).uploadsEnabled; }
    catch { checks.privateMedia = false; }
  }
  if (env.MNML_RENDERING_ENABLED === "true")
    checks.rendering = checks.privateMedia === true && Boolean((env.MNMLAPI || env.MNML_API_KEY)?.trim());
  if (env.MNML_GUEST_SUBMISSION_ENABLED==="true") checks.guestActivation=Boolean(guestActivation(env));
  if (env.MNML_SUBMISSION_ENABLED === "true") {
    if (env.VN_STUDIO_ACTIVATION_MODE==="public")
      checks.publicSubmission = checks.rendering === true && checks.guestActivation === true;
    else if (env.MNML_NONCOMMERCIAL_BUDGET_ID)
      checks.noncommercialSubmission = checks.rendering === true && Boolean(noncommercialBudgetId(env));
    else
      checks.controlledSubmission = checks.rendering === true && Boolean(env.MNML_TEST_CAMPAIGN_ID?.trim());
  }
  return checks;
}
