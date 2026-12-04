import { RenderError } from "./mnml.ts";
import { studioDailyCapMicrousd } from "./studio-daily-cost.ts";

async function readMnml<T>(key: string, path: "account" | "engines", http: typeof fetch): Promise<T> {
  const response = await http(`https://api.mnml.ai/v2/${path}`, {
    headers: {Authorization:`Bearer ${key}`}, cache:"no-store", redirect:"error", signal:AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("Provider preflight unavailable");
  return (await response.json()).data;
}

type Account = {tier?: string; balance_usd?: number; limits?: {daily_usd?: number|null}};

function publicAccountStatus(account: Account, outputs: number) {
  const limit = account?.limits?.daily_usd;
  return {
    paidApiWallet: account?.tier === "paid",
    enforcedDailyLimitMicrousd: typeof limit === "number" && Number.isFinite(limit) ? Math.round(limit * 1_000_000) : null,
    enoughBalance: typeof account?.balance_usd === "number" && Number.isFinite(account.balance_usd) &&
      Number.isSafeInteger(outputs) && outputs>=1 && outputs<=5 && Math.floor(account.balance_usd * 1_000_000)>=99000 * outputs,
  };
}

export async function mnmlPublicAccountStatus(key: string, http = fetch, outputs = 1) {
  return publicAccountStatus(await readMnml<Account>(key,"account",http),outputs);
}

// The authenticated catalog reports our account's render_usd per still image.
export async function verifyTestRenderQuote(key: string, http = fetch, references = 0, outputs = 1, publicAccess = false): Promise<number> {
  try {
    const [catalog, account] = await Promise.all([
      readMnml<{engines?: {id:string;available?: boolean; prices?:{render_usd?:number}; capabilities?:{max_references?:number}}[]}>(key,"engines",http),
      readMnml<Account>(key,"account",http),
    ]);
    const fast = catalog?.engines?.find((engine: {id: string}) => engine.id === "v4.5-fast");
    const supportedReferences = fast?.capabilities?.max_references;
    if (references > 0 && (!Number.isSafeInteger(supportedReferences) || references > (supportedReferences ?? 0)))
      throw new RenderError(400, "The current model does not support this reference selection");
    const {paidApiWallet,enforcedDailyLimitMicrousd,enoughBalance}=publicAccountStatus(account,outputs);
    // Compare the number of payable stills. MNML may represent the same
    // ceiling with a fractional difference due to conversion from credits.
    if (publicAccess && (!paidApiWallet || !enforcedDailyLimitMicrousd ||
        enforcedDailyLimitMicrousd < outputs*99000 ||
        Math.floor(enforcedDailyLimitMicrousd/99000)>Math.floor(studioDailyCapMicrousd/99000)))
      throw new RenderError(503,"MNML paid API status or enforced daily limit could not be verified");
    if (fast?.available === true && fast.prices?.render_usd === 0.099 && enoughBalance) return 99000;
  } catch (error) {
    if (error instanceof RenderError) throw error;
    // Keep account information and provider error bodies out of API responses.
  }
  throw new RenderError(503, "The approved test rendering price or balance could not be verified");
}
