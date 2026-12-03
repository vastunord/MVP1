import type { MetadataRoute } from "next";
import { publicOrigin, publicIndexingEnabled } from "@/lib/public-index";
import { homepageOnly } from "@/lib/homepage-surface";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  if (!publicIndexingEnabled(process.env))
    return { rules: { userAgent: "*", disallow: "/" } };
  if (homepageOnly()) return {
    rules:{userAgent:"*",allow:["/$","/en$"],disallow:"/"},
    sitemap:publicOrigin+"/sitemap.xml",
  };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/app",
        "/admin",
        "/api/",
        "/*login",
        "/*signup",
        "/*password",
        "/*verify-email",
        "/*onboarding",
        "/*newsletter/",
      ],
    },
    sitemap: publicOrigin + "/sitemap.xml",
  };
}
