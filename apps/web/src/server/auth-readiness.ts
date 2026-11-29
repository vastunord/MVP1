import { isPreviewDatabase } from "./preview-target.ts";
import { isProductionDatabase } from "./production-target.ts";

export type OAuthProvider = "google" | "github" | "apple";
type Environment = Record<string, string | undefined>;
export const productionAuthOrigin = "https://vastunord-web.vercel.app";
export const productionGoogleClientId = "745141072579-kh9ba73n80se22h308bgsn8bs1dlbt2d.apps.googleusercontent.com";
export function isProduction(env: Environment = process.env) {
  return env.APP_ENV === "production" || env.VERCEL_ENV === "production";
}

export function acceptanceEmailAllowed(email: unknown, env: Environment = process.env) {
  return env.AUTH_ACCESS_MODE !== "invitation" ||
    (typeof email === "string" && email.trim().toLowerCase() === "contact@vastu.no");
}
export type AuthReadiness = {
  ready: boolean;
  missing: string[];
  providers: OAuthProvider[];
};

export function authBaseUrl(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  if (env.APP_ENV === "preview") {
    if (
      env.VERCEL_ENV !== "preview" ||
      !env.VERCEL_URL ||
      !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.vercel\.app$/i.test(env.VERCEL_URL)
    )
      return undefined;
    return `https://${env.VERCEL_URL}`;
  }
  try {
    const url = new URL(env.BETTER_AUTH_URL ?? "");
    if (isProduction(env) && url.origin !== productionAuthOrigin) return undefined;
    const localHttp =
      env.APP_ENV !== "production" &&
      env.VERCEL_ENV !== "production" &&
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      url.href === url.origin + "/" &&
      (url.protocol === "https:" || localHttp)
    )
      return url.origin;
  } catch {
    // The email/password and OAuth routes stay closed without a canonical origin.
  }
  return undefined;
}

export function isTrustedMutationOrigin(
  origin: string | null,
  authUrl: string | undefined,
): boolean {
  if (!origin || !authUrl) return false;
  try {
    const expected = new URL(authUrl);
    return (
      ["http:", "https:"].includes(expected.protocol) &&
      origin === expected.origin
    );
  } catch {
    return false;
  }
}

export function oauthConfiguration(env: Environment) {
  const origin = authBaseUrl(env);
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = (env.GOOGLE_CLIENT_SECRET || env.GoogleOauth)?.trim();
  const ready = env.GOOGLE_OAUTH_ENABLED === "true" && origin && clientId && clientSecret
    && (!isProduction(env) || clientId === productionGoogleClientId);
  return {
    socialProviders: ready ? { google: { clientId, clientSecret, requireEmailVerification: true as const } } : {},
    trustedOrigins: async () => origin ? [origin] : [],
  };
}

export function authReadiness(
  env: Record<string, string | undefined> = process.env,
): AuthReadiness {
  const missing: string[] = [];
  if (env.VERCEL_ENV && env.APP_ENV !== env.VERCEL_ENV) missing.push("APP_ENV");
  if (
    (env.APP_ENV === "production" || env.VERCEL_ENV === "production") &&
    env.AUTH_ENABLED !== "true"
  )
    missing.push("AUTH_ENABLED");
  if (!env.DATABASE_URL) missing.push("DATABASE_URL");
  else if (isProduction(env) && !isProductionDatabase(env.DATABASE_URL))
    missing.push("Production DATABASE_URL");
  if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32)
    missing.push("BETTER_AUTH_SECRET");
  if (env.AUTH_EMAIL_PROVIDER !== "resend") missing.push("AUTH_EMAIL_PROVIDER");
  if (!env.RESEND_API_KEY) missing.push("RESEND_API_KEY");
  if (!env.AUTH_EMAIL_FROM) missing.push("AUTH_EMAIL_FROM");
  if (!authBaseUrl(env))
    missing.push(env.APP_ENV === "preview" ? "VERCEL_URL" : "BETTER_AUTH_URL");
  if (env.APP_ENV === "preview" && !isPreviewDatabase(env.DATABASE_URL))
    missing.push("Preview DATABASE_URL");
  const providers = Object.keys(
    oauthConfiguration(env).socialProviders,
  ) as OAuthProvider[];
  return { ready: missing.length === 0, missing, providers };
}

export function verifiedSessionUserId(session: unknown, env: Environment = process.env): string | null {
  if (!session || typeof session !== "object" || !("user" in session))
    return null;
  const user = session.user;
  if (
    !user ||
    typeof user !== "object" ||
    !("id" in user) ||
    !("emailVerified" in user)
  )
    return null;
  return typeof user.id === "string" &&
    user.id.length > 0 &&
    user.emailVerified === true && acceptanceEmailAllowed("email" in user ? user.email : undefined, env)
    ? user.id
    : null;
}
