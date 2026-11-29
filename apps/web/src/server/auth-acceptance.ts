import type { BetterAuthOptions } from "better-auth";
import { APIError, createAuthMiddleware, getAuthoritativeSessionFromCtx } from "better-auth/api";
import { acceptanceEmailAllowed, verifiedSessionUserId } from "./auth-readiness.ts";

type Environment = Record<string, string | undefined>;
const emailEntryPaths = new Set(["/sign-up/email", "/sign-in/email", "/send-verification-email", "/request-password-reset"]);
type UserValidation = NonNullable<NonNullable<BetterAuthOptions["user"]>["validateUserInfo"]>;

export function acceptanceIdentityPolicy(env: Environment) {
  const validateUserInfo = ({ user, source }: Parameters<UserValidation>[0]) => {
      if (!acceptanceEmailAllowed(user.email, env)) return { error: "acceptance_invitation_required" };
      if (source.method !== "oauth") return;
      if (source.oauth?.providerId !== "google" || user.emailVerified !== true)
        return { error: "verified_google_identity_required" };
  };
  return {
    user: { modelName: "User", validateUserInfo },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (emailEntryPaths.has(ctx.path) && !acceptanceEmailAllowed(ctx.body?.email, env))
          throw new APIError("FORBIDDEN", {code: "ACCEPTANCE_INVITATION_REQUIRED", message: "This test is available to invited participants."});
        if (ctx.path === "/link-social" &&
            !verifiedSessionUserId(await getAuthoritativeSessionFromCtx(ctx), env))
          throw new APIError("UNAUTHORIZED", {code: "VERIFIED_SESSION_REQUIRED", message: "Sign in with your verified email before connecting Google."});
      }),
    },
    account: {
      modelName: "Account", encryptOAuthTokens: true,
      accountLinking: { enabled: true, disableImplicitLinking: true, requireLocalEmailVerified: true, allowDifferentEmails: false },
      storeStateStrategy: "database" as const, skipStateCookieCheck: false,
    },
  };
}
