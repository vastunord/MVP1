import { publicHref, type Locale } from "./i18n.ts";

export function homepageOnly(env: Record<string, string | undefined> = process.env) {
  return env.VN_RENDER_HOMEPAGE_ONLY === "true" ||
    (env.APP_ENV === "production" && env.VERCEL_ENV === "production");
}

export type HomePanel = "contact" | "privacy" | "terms" | "faq";
export const homePanelHref=(panel:HomePanel,locale:Locale)=>publicHref("/",locale)+"#"+panel;

export function homePanel(value: string): HomePanel | undefined {
  if (value === "contact" || value === "privacy" || value === "terms" || value === "faq") return value;
}

export function publicInformationPath(path: string) {
  return /^(?:\/en)?\/(?:gallery|about|contact|virtual-staging|resources(?:\/[a-z0-9-]+|\/journal\/[a-z0-9-]+)?)\/?$/.test(path);
}

type HomepageRoute = "allow" | "hidden" | {offer:string} | {panel:HomePanel;home:string};

export function homepageRoute(path: string, query: URLSearchParams): HomepageRoute {
  const normalized = path.replace(/\/+$/, "") || "/";
  const en = normalized === "/en" || normalized.startsWith("/en/");
  const localized = en ? normalized.slice(3) || "/" : normalized;
  if (["/pricing","/features","/services"].includes(localized)) return {offer:(en ? "/en" : "")+"/virtual-staging"};
  if (localized === "/" || publicInformationPath(normalized) || /^\/guest-result(?:\/manage)?$/.test(localized) ||
    /^\/newsletter\/(?:confirm|unsubscribe)$/.test(localized) ||
    normalized === "/admin/contacts" || normalized === "/robots.txt" || normalized === "/sitemap.xml" ||
    normalized.startsWith("/api/") ||
    /^\/(?:brand|fonts|media|reference|photos|images|gallery|visuals)\/.+\.(?:png|jpe?g|webp|avif|svg|woff2?|mp4|webm|txt)$/i.test(normalized) ||
    /^\/(?:icon\.svg|favicon\.ico|apple-touch-icon\.png)$/.test(normalized) ||
    (/^\/(?:login|forgot-password|reset-password|verify-email)$/.test(localized) &&
      query.get("returnTo") === "/admin/contacts")) return "allow";
  const panel = homePanel(localized.slice(1));
  if (panel) return { panel, home: en ? "/en" : "/" };
  return "hidden";
}
