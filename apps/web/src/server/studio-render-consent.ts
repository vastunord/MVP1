import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { renderConsentText, renderConsentVersion, type RenderConsentLocale } from "../lib/render-processing-consent.ts";
import { RenderError } from "./mnml.ts";

function canonicalSnapshot(value:unknown) {
  return JSON.stringify(value,(_key,item:unknown)=>{
    if (!item || typeof item!=="object" || Array.isArray(item)) return item;
    return Object.fromEntries(Object.entries(item).sort(([left],[right])=>left<right ? -1 : left>right ? 1 : 0));
  });
}
export const snapshotHash = (value: unknown) => createHash("sha256").update(canonicalSnapshot(value)).digest("hex");
export const refinementVersion = "prana-interior-refinement-v1";
export const renderBriefPrefix = "vn:studio-render:brief:";
type ConsentSnapshot = {
  principal: string;
  session: string;
  request: {id:string; prompt:string; ratio:string; count:number; ids:string[]; declaration:string;parent?:string;
    requirements?:string;historyRevision?:string};
  source: unknown[];
  lineage: unknown;
  locale: RenderConsentLocale;
  scope: string;
};

function receiptMac(snapshot: ConsentSnapshot, time: number, secret: string) {
  return createHmac("sha256",secret).update(canonicalSnapshot([renderConsentVersion,time,snapshot])).digest("hex");
}

export function newRenderConsent(snapshot: ConsentSnapshot, secret: string, now = Date.now()) {
  if (snapshot.request.declaration !== renderConsentVersion || !snapshot.scope || secret.length < 32)
    throw new RenderError(403,"Accept the current render declaration");
  return now + "." + receiptMac(snapshot,now,secret);
}

export function verifyRenderConsent(snapshot: ConsentSnapshot, token: unknown, secret: string, now = Date.now()) {
  if (typeof token !== "string" || !/^\d{13}\.[a-f0-9]{64}$/.test(token) ||
    snapshot.request.declaration !== renderConsentVersion || !snapshot.scope || secret.length < 32)
    throw new RenderError(403,"Accept the current render declaration");
  const [issued, mac] = token.split(".");
  const time = Number(issued);
  if (time > now || time + 300_000 <= now ||
      !timingSafeEqual(Buffer.from(mac,"hex"), Buffer.from(receiptMac(snapshot,time,secret),"hex")))
    throw new RenderError(403,"The brief or its source images changed. Confirm the declaration again.");
  return {
    receiptId: createHash("sha256").update(token,"utf8").digest("hex"),
    version: renderConsentVersion,
    textHash: createHash("sha256").update(renderConsentText[snapshot.locale],"utf8").digest("hex"),
    locale: snapshot.locale,
    acceptedAt: new Date(time).toISOString(),
    briefRevision: snapshotHash(snapshot.request.prompt),
    sourceRevision: snapshotHash(snapshot.source),
    lineageRevision: snapshotHash(snapshot.lineage),
    ...(snapshot.request.requirements ? {requirementsRevision:snapshotHash(snapshot.request.requirements)} : {}),
    ...(snapshot.request.historyRevision ? {historyRevision:snapshot.request.historyRevision} : {}),
    scope: snapshot.scope,
  };
}

export type RenderConsent = ReturnType<typeof verifyRenderConsent>;
