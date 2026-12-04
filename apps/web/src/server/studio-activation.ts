import { authBaseUrl } from "./auth-readiness.ts";
import { guestIdentity, validDeliveryEmail } from "./guest-studio.ts";
import { productionStore } from "./production-target.ts";
import { guestBudgetId } from "./retail-render-budget.ts";
import { studioVerificationStatus } from "./studio-challenge.ts";

export const publicStudioScope = "reviewed-mnml-paid-owned-design-no-personal-data-v1";

export function controlledTestEmails(env: Record<string, string | undefined> = process.env) {
  const primary=env.VN_STUDIO_TEST_EMAIL?.trim().toLowerCase() ?? "";
  const second=env.VN_STUDIO_SECOND_TEST_EMAIL?.trim().toLowerCase() ?? "";
  if (!validDeliveryEmail(primary) || (second && (!validDeliveryEmail(second) || second===primary))) return [];
  return second ? [primary,second] : [primary];
}

export function isControlledTester(principal:string, secret:string, env:Record<string,string|undefined> = process.env) {
  return controlledTestEmails(env).some(email=>guestIdentity("email",email,secret)===principal);
}

export function guestActivation(env: Record<string, string | undefined> = process.env) {
  const budget = guestBudgetId(env);
  const mode = env.VN_STUDIO_ACTIVATION_MODE;
  const scope = env.VN_STUDIO_MNML_PROCESSING_SCOPE?.trim() ?? "";
  const allowedScope = mode==="controlled"
    ? scope==="mnml-api-terms-20261023-private-synthetic-evaluation" && controlledTestEmails(env).length>0
    : mode==="public" && scope===publicStudioScope;
  if (!budget || !Object.values(studioVerificationStatus(env)).every(Boolean) ||
      authBaseUrl(env) !== "https://vastunord-web.vercel.app" || env.BLOB_STORE_ID !== productionStore ||
      env.VN_STUDIO_PRIVATE_INTAKE !== "true" || !env.CRON_SECRET ||
      !allowedScope || (mode!=="controlled" && mode!=="public") ||
      env.NeonCodexAdmin || env.DIRECT_DATABASE_URL)
    return null;
  return {budget,mode,scope};
}
