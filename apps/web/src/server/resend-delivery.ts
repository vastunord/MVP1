import "server-only";
import type { studioResultEmail } from "./studio-result-email.ts";

const resendOrigin = "https://api.resend.com";
type Failure = "transport-unconfigured" | "transport-unavailable" | "transport-rejected" | "delivery-conflict";
export class ResendDeliveryError extends Error {
  readonly reason:Failure;
  readonly retryable:boolean;
  constructor(reason:Failure,retryable:boolean) {
    super("Transactional email delivery failed");
    this.reason=reason;
    this.retryable=retryable;
  }
}

const supportedEvents = ["sent","delivery_delayed","delivered","bounced","complained","failed","suppressed"] as const;
export type ResendStatus = (typeof supportedEvents)[number];
const isMessageId = (value:unknown):value is string => typeof value==="string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

function resendCredentials() {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.AUTH_EMAIL_FROM;
  if (process.env.AUTH_EMAIL_PROVIDER !== "resend" || !key || !from) throw new ResendDeliveryError("transport-unconfigured",false);
  return {key,from};
}

async function sendResend(to:string,content:{subject:string;text:string} & Partial<ReturnType<typeof studioResultEmail>>,deliveryKey?:string,cc?:string) {
  const {key,from} = resendCredentials();
  const response = await fetch(resendOrigin+"/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(deliveryKey ? {"Idempotency-Key":deliveryKey} : {}),
    },
    body: JSON.stringify({from,to:[to],...(cc && cc!==to ? {cc:[cc]} : {}),...content}),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  }).catch(()=>{throw new ResendDeliveryError("transport-unavailable",true);});
  if (response.status === 409) {
    const conflict = await response.json().catch(()=>null) as {name?: unknown}|null;
    throw new ResendDeliveryError("delivery-conflict",conflict?.name==="concurrent_idempotent_requests");
  }
  if (!response.ok) {
    const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
    throw new ResendDeliveryError(retryable ? "transport-unavailable" : "transport-rejected",retryable);
  }
  const result = await response.json().catch(()=>null) as {id?:unknown}|null;
  if (!isMessageId(result?.id)) throw new ResendDeliveryError("transport-unavailable",true);
  return {id:result.id};
}

/** Server-side transactional mail. Provider responses may contain recipient information. */
export async function sendTransactionalEmail(
  to: string,
  subject: string,
  text: string,
  deliveryKey?: string,
  cc?: string,
) {
  await sendResend(to,{subject,text},deliveryKey,cc);
}

export function sendStudioResultEmail(to:string,content:ReturnType<typeof studioResultEmail>,deliveryKey:string) {
  return sendResend(to,content,deliveryKey);
}

export async function studioMailStatus(id:string):Promise<ResendStatus|undefined> {
  if (!isMessageId(id)) return undefined;
  const {key} = resendCredentials();
  const response = await fetch(resendOrigin+"/emails/"+encodeURIComponent(id),{
    headers:{Authorization:`Bearer ${key}`},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000),
  });
  if (!response.ok) return undefined;
  const data = await response.json() as {last_event?:unknown};
  return supportedEvents.find(status=>status===data.last_event);
}
