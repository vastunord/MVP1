// These two local records describe independent choices on this device.
export const CONSENT_KEY = "vn-cookie-choices";
export const NEWSLETTER_KEY = "vn-newsletter-display";
export const CONSENT_VERSION = 1;
const NEWSLETTER_VERSION = 1;
const changed = "vn:visitor-preferences";
const memory = new Map<string, string>();

export type CookieChoices = {
  version: number;
  decidedAt: string;
  statistics: boolean;
  marketing: boolean;
};
export type NewsletterDisplay = "minimized" | "confirmed";

export function readPreference(key: string): string | null {
  try {
    return memory.get(key) ?? window.localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

function savePreference(key: string, value: object) {
  const serialized = JSON.stringify(value);
  try {
    window.localStorage.setItem(key, serialized);
    memory.delete(key);
  } catch {
    memory.set(key, serialized);
  }
  window.dispatchEvent(new Event(changed));
}

export function observePreferences(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(changed, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(changed, notify);
  };
}

export function parseCookieChoices(raw: string | null): CookieChoices | null {
  try {
    const data = JSON.parse(raw ?? "null");
    if (
      data?.version === CONSENT_VERSION &&
      typeof data.statistics === "boolean" &&
      typeof data.marketing === "boolean" &&
      typeof data.decidedAt === "string" &&
      Number.isFinite(Date.parse(data.decidedAt))
    )
      return data;
  } catch {
    /* A damaged record requires a new choice. */
  }
  return null;
}

export function saveCookieChoices(statistics: boolean, marketing: boolean) {
  const decidedAt = new Date().toISOString();
  savePreference(CONSENT_KEY, {
    version: CONSENT_VERSION,
    decidedAt,
    statistics,
    marketing,
  });
  if (typeof window !== "undefined" && window.crypto?.randomUUID) {
    const id = window.crypto.randomUUID();
    savePreference(receiptPrefix + id, { id, decidedAt, version: CONSENT_VERSION, statistics, marketing });
    void syncChoiceReceipts();
  }
}

// Separate outbox keys preserve choices made simultaneously in different tabs.
const receiptPrefix = "vn-pending-privacy-receipt:";
const sending = new Set<string>();
function queuedReceiptKeys() {
  const keys = new Set(memory.keys());
  try { Object.keys(window.localStorage).forEach(key => keys.add(key)); } catch { /* Session memory is still available. */ }
  return [...keys].filter(key => key.startsWith(receiptPrefix));
}
export function pendingChoiceReceipt() { return queuedReceiptKeys().length > 0; }
export async function syncChoiceReceipts() {
  if (typeof window.fetch !== "function") return;
  for (const key of queuedReceiptKeys()) {
    if (sending.has(key)) continue;
    const body = readPreference(key);
    if (!body) continue;
    sending.add(key);
    try {
      const reply = await window.fetch("/api/privacy/choices", {
        method: "POST", headers: { "content-type": "application/json" }, keepalive: true, body,
      });
      if (!reply.ok || (await reply.json()).status !== "recorded") break;
      memory.delete(key);
      try { window.localStorage.removeItem(key); } catch { /* Memory-only browser. */ }
      window.dispatchEvent(new Event(changed));
    } catch { break; }
    finally { sending.delete(key); }
  }
}

export function parseNewsletterDisplay(
  raw: string | null,
): NewsletterDisplay | null {
  try {
    const data = JSON.parse(raw ?? "null");
    if (
      data?.version === NEWSLETTER_VERSION &&
      (data.state === "minimized" || data.state === "confirmed")
    ) {
      return data.state;
    }
  } catch {
    /* Unknown invitation states are ignored. */
  }
  return null;
}

export function setNewsletterDisplay(state: NewsletterDisplay) {
  savePreference(NEWSLETTER_KEY, { version: NEWSLETTER_VERSION, state });
}
