import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { createDatabase } from "./db";
import { sendAuthEmail } from "./auth-email";
import { authBaseUrl, oauthConfiguration } from "./auth-readiness";
import { acceptanceIdentityPolicy } from "./auth-acceptance";
import { homepageOnly } from "../lib/homepage-surface";

const baseURL = authBaseUrl();
const database = createDatabase();

export const auth = betterAuth({
  database: prismaAdapter(database, { provider: "postgresql" }),
  databaseHooks: {
    user: { create: { async before() {
      if (homepageOnly()) return false;
    } } },
    session: { create: { async before(session) {
      const active = await database.user.count({ where: { id: session.userId, deletionRequestedAt: null } });
      return active === 1 ? { data: session } : false;
    } } },
  },
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL,
  emailAndPassword: {
    enabled: true,
    disableSignUp: homepageOnly(),
    requireEmailVerification: true,
    autoSignIn: false,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }, request) =>
      sendAuthEmail(user.email, "password-reset", url, request),
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }, request) =>
      sendAuthEmail(user.email, "verification", url, request),
  },
  ...oauthConfiguration(process.env),
  ...acceptanceIdentityPolicy(process.env),
  session: { modelName: "Session" },
  verification: { modelName: "Verification" },
  rateLimit: {
    enabled: true,
    storage: "database",
    modelName: "RateLimit",
    window: 60,
    max: 30,
  },
});
