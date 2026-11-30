export const supportTopics = ["support", "sales", "partnership", "feedback", "watermark"] as const;
export type SupportTopic = typeof supportTopics[number];
export const contactPolicy = "contact-reply-v1";
export const isReceiptId = (v: unknown): v is string =>
  typeof v === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);

export function parseSupport(body: Record<string, unknown>) {
  const { id, locale, topic } = body;
  if (!isReceiptId(id) || (locale !== "nb-NO" && locale !== "en") ||
      !supportTopics.includes(topic as SupportTopic) || body.permission !== true || body.policy !== contactPolicy)
    return null;
  const clean = (s: unknown) => typeof s === "string" ? s.trim() : "";
  const name = clean(body.name), email = clean(body.email).toLowerCase(), phone = clean(body.phone), message = clean(body.message);
  if (!name || name.length > 100 || email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ||
      (phone && !/^[+\d(). -]{5,32}$/.test(phone)) || message.length < 10 || message.length > 4000 ||
      /[\u0000-\u001f\u007f]/.test(name + email) || message.includes("\u0000")) return null;
  return { id, name, email, phone: phone || null, message, topic: topic as SupportTopic, locale, policyVersion: contactPolicy };
}

// Authorization is bound to the verified Better Auth user ID, never an address or a client-supplied role.
export function supportOperator(userId: string, allowlist: string | undefined) {
  return Boolean(userId && allowlist?.split(",").some(entry => entry.trim() === userId));
}
