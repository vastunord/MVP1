import { authBaseUrl } from "./auth-readiness.ts";
import { productionStore } from "./production-target.ts";
import { guestBudgetId } from "./retail-render-budget.ts";
import { studioVerificationStatus } from "./studio-challenge.ts";

export function guestActivation(env: Record<string, string | undefined> = process.env) {
  const budget = guestBudgetId(env);
  const mode = env.VN_STUDIO_ACTIVATION_MODE;
  if (!budget || !Object.values(studioVerificationStatus(env)).every(Boolean) ||
      authBaseUrl(env) !== "https://vastunord-web.vercel.app" || env.BLOB_STORE_ID !== productionStore ||
      env.VN_STUDIO_PRIVATE_INTAKE !== "true" || !env.CRON_SECRET ||
      !env.VN_STUDIO_MNML_PROCESSING_SCOPE?.trim() ||
      !(mode === "public" || (mode === "controlled" && env.VN_STUDIO_TEST_EMAIL?.trim())) ||
      env.NeonCodexAdmin || env.DIRECT_DATABASE_URL)
    return null;
  return {budget,mode};
}
