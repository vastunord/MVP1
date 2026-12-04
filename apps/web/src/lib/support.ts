export const renderIncreasePolicy = "render-allowance-v1";
export const supportTopics = ["support", "sales", "partnership", "feedback", "watermark"] as const;
export type SupportTopic = typeof supportTopics[number];
export const contactPolicy = "contact-reply-v1";
export const pranaSupportPrefix = "[Prana · support]\n";
export const pranaSupportDisplayPrefix = "[Prāṇa · support]\n";
export function displaySupportMessage(message:string) {
  return message.startsWith(pranaSupportPrefix)
    ? pranaSupportDisplayPrefix+message.slice(pranaSupportPrefix.length) : message;
}
export const pranaSupportDraftKey = "vn:prana-support-draft:v1";
export function supportBrowserFamily(userAgent: string) {
  const match=/(?:Edg|EdgA|EdgiOS)\/(\d{1,3})\b/.exec(userAgent);
  if(match) return "Edge "+match[1];
  for(const [family,pattern] of [["Firefox",/(?:Firefox|FxiOS)\/(\d{1,3})\b/],["Chrome",/(?:Chrome|CriOS)\/(\d{1,3})\b/],["Safari",/Version\/(\d{1,3})\b.*Safari\//]] as const){
    const result=pattern.exec(userAgent);if(result)return family+" "+result[1];
  }
  return null;
}
export function csvCell(value: string) {
  const sanitized=value.replace(/\u0000/g,"");
  const guarded=/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(sanitized) ? "'"+sanitized : sanitized;
  return '"'+guarded.replace(/"/g,'""')+'"';
}

export function readSharedPranaDraft(value: string | null, now = Date.now()): string | null {
  if (!value || value.length > 16000) return null;
  try {
    const item = JSON.parse(value);
    if (!Number.isSafeInteger(item.createdAt) || item.createdAt > now || now-item.createdAt > 10*60_000 ||
      typeof item.text !== "string" || !item.text.trim() || item.text.length>3600) return null;
    return item.text.trim();
  } catch { return null; }
}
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
  const shared = topic === "support" && body.source === "prana";
  const device=body.includeDevice===true && topic==="support" && typeof body.browser==="string" && /^(?:Chrome|Safari|Edge|Firefox) [1-9]\d{0,2}$/.test(body.browser) ?
    "\n\n[Browser: "+body.browser+"]" : "";
  return { id, name, email, phone: phone || null, message:(shared ? pranaSupportPrefix : "")+message+device,
    topic: topic as SupportTopic, locale, policyVersion: contactPolicy };
}

// Authorization is bound to the verified Better Auth user ID, never an address or a client-supplied role.
export function supportOperator(userId: string, allowlist: string | undefined) {
  return Boolean(userId && allowlist?.split(",").some(entry => entry.trim() === userId));
}
