import "server-only";

/** Server-side transactional mail. Provider responses may contain recipient information. */
export async function sendTransactionalEmail(
  to: string,
  subject: string,
  text: string,
  deliveryKey?: string,
  cc?: string,
) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.AUTH_EMAIL_FROM;
  if (process.env.AUTH_EMAIL_PROVIDER !== "resend" || !key || !from)
    throw new Error("Transactional email delivery is unconfigured");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(deliveryKey ? {"Idempotency-Key":deliveryKey} : {}),
    },
    body: JSON.stringify({ from, to: [to], ...(cc && cc !== to ? {cc:[cc]} : {}), subject, text }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Transactional email delivery failed");
}
