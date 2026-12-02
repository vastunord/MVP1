import { createHmac } from "node:crypto";

export class BlobQuotaChanged extends Error {}

type Entry = {hour: number; visitor: string; user?: string};
type DailyWindow = {day: number; entries: Entry[]};
type LegacyWindow = {hour: number; callers: string[]};
export type QuotaStore = {
  read(): Promise<{window: DailyWindow | LegacyWindow; etag: string} | null>;
  save(value: DailyWindow, etag?: string): Promise<boolean>;
};

// Both routes share this fixed UTC allowance. Failed/uncertain inferences retain their slot.
export const pranaLimits = {perHour: 5, totalPerHour: 60, perDay: 20, totalPerDay: 240};
const digestPattern = /^[a-f0-9]{64}$/;

function activeEntries(window: DailyWindow | LegacyWindow, day: number, hour: number): Entry[] {
  if ("day" in window) {
    if (!Number.isSafeInteger(window.day) || window.day > day || !Array.isArray(window.entries) ||
        window.entries.length > pranaLimits.totalPerDay || !window.entries.every(e =>
          e && Number.isSafeInteger(e.hour) && e.hour <= hour && Math.floor(e.hour / 24) === window.day &&
          typeof e.visitor === "string" && digestPattern.test(e.visitor) &&
          (e.user === undefined || (typeof e.user === "string" && digestPattern.test(e.user)))))
      throw Error("Quota record unavailable");
    return window.day === day ? window.entries : [];
  }
  // Retain the previous deployment's last hourly window, including its original HMAC identities.
  if (!Number.isSafeInteger(window.hour) || window.hour > hour || !Array.isArray(window.callers) ||
      window.callers.length > pranaLimits.totalPerHour || !window.callers.every(k => typeof k === "string" && digestPattern.test(k)))
    throw Error("Quota record unavailable");
  return Math.floor(window.hour / 24) === day ? window.callers.map(visitor => ({hour: window.hour, visitor})) : [];
}

export async function reserveConsultation(store: QuotaStore, client: string, secret: string, now = Date.now(), userId?: string) {
  if (secret.length < 32 || !client) throw Error("Quota identity unavailable");
  const hour = Math.floor(now / 3_600_000);
  const day = Math.floor(hour / 24);
  const hash = (value: string) => createHmac("sha256", secret).update(value).digest("hex");
  const user = userId ? hash("prana-account:" + day + ":" + userId) : undefined;
  const visitorKeys = new Map<number,string>();
  function visitorKey(bucket: number) {
    let key = visitorKeys.get(bucket);
    if (!key) {
      key = hash("prana:" + bucket + ":" + client);
      visitorKeys.set(bucket,key);
    }
    return key;
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const record = await store.read().catch(error => {
      if (error instanceof BlobQuotaChanged) return undefined;
      throw error;
    });
    if (record===undefined) continue;
    if (record && !record.etag) throw Error("Quota record unavailable");
    const entries = record ? activeEntries(record.window, day, hour) : [];
    const current = entries.filter(e => e.hour === hour);
    const byVisitor = (e: Entry) => e.visitor === visitorKey(e.hour);
    const byAccount = (e: Entry) => e.user === user;
    if (entries.length >= pranaLimits.totalPerDay || current.length >= pranaLimits.totalPerHour ||
        entries.filter(byVisitor).length >= pranaLimits.perDay || current.filter(byVisitor).length >= pranaLimits.perHour ||
        (user && (entries.filter(byAccount).length >= pranaLimits.perDay || current.filter(byAccount).length >= pranaLimits.perHour)))
      return false;
    const next = {day, entries: [...entries, {hour, visitor: visitorKey(hour), ...(user ? {user} : {})}]};
    if (await store.save(next, record?.etag)) return true;
  }
  throw new BlobQuotaChanged("Quota record changed repeatedly");
}
