import { createHmac } from "node:crypto";
import { isIP } from "node:net";

const disposableDomains = new Set([
  "10minutemail.com", "10minutemail.net", "dispostable.com", "emailondeck.com", "getnada.com",
  "guerrillamail.com", "guerrillamail.net", "maildrop.cc", "mailinator.com", "moakt.com",
  "sharklasers.com", "temp-mail.org", "tempmail.com", "throwawaymail.com", "yopmail.com",
]);

export function disposableRenderEmail(email: string) {
  const labels=email.toLowerCase().split("@").at(-1)?.split(".") ?? [];
  return labels.some((_,index)=>disposableDomains.has(labels.slice(index).join(".")));
}

export function renderNetwork(request: Request) {
  const ip=request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (isIP(ip)===4) return ip.split(".").slice(0,3).join(".")+".0/24";
  if (isIP(ip)!==6) return "";
  const normalized=new URL("http://["+ip+"]/").hostname.slice(1,-1);
  const [left,right]=normalized.split("::");
  const before=left ? left.split(":") : [], after=right ? right.split(":") : [];
  const words=right===undefined ? before : [...before,...Array(8-before.length-after.length).fill("0"),...after];
  if (words.slice(0,6).join(":")==="0:0:0:0:0:ffff") {
    const high=parseInt(words[6],16), low=parseInt(words[7],16);
    return [high>>8,high&255,low>>8,0].join(".")+"/24";
  }
  return words.slice(0,4).join(":")+"…";
}

export function studioNetworkKey(network: string, secret: string) {
  return createHmac("sha256",secret).update("studio-render-network:"+(network || "shared")).digest("hex");
}
