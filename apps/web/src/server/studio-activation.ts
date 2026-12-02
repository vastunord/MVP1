import { authBaseUrl } from "./auth-readiness.ts";
import { validDeliveryEmail } from "./guest-studio.ts";
import { productionStore } from "./production-target.ts";
import { guestBudgetId } from "./retail-render-budget.ts";
import { studioVerificationStatus } from "./studio-challenge.ts";

export function guestActivation(env: Record<string, string | undefined> = process.env) {
  const budget = guestBudgetId(env);
  const mode = env.VN_STUDIO_ACTIVATION_MODE;
  const scope = env.VN_STUDIO_MNML_PROCESSING_SCOPE?.trim() ?? "";
  const allowedScope = mode==="controlled"
    ? scope==="mnml-api-terms-20261023-private-synthetic-evaluation" && validDeliveryEmail(env.VN_STUDIO_TEST_EMAIL?.trim() ?? "")
    : mode==="public" && /^reviewed-[a-z0-9][a-z0-9-]{1,80}$/.test(scope);
  if (!budget || !Object.values(studioVerificationStatus(env)).every(Boolean) ||
      authBaseUrl(env) !== "https://vastunord-web.vercel.app" || env.BLOB_STORE_ID !== productionStore ||
      env.VN_STUDIO_PRIVATE_INTAKE !== "true" || !env.CRON_SECRET ||
      !allowedScope || (mode!=="controlled" && mode!=="public") ||
      env.NeonCodexAdmin || env.DIRECT_DATABASE_URL)
    return null;
  return {budget,mode,scope};
}
