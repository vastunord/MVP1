import { PersonalWorkspace } from "@/components/personal-workspace";
import { BillingAccount } from "@/components/billing-account";
import { AccountScreen } from "@/components/project-screens";
import "@/app/globals.css";
import "@/app/glass.css";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const {
      mode,
      lang,
      theme: requestedTheme,
      media,
      account,
    } = await searchParams,
    locale = lang === "en" ? "en" : "nb-NO",
    theme =
      requestedTheme === "dark"
        ? "dark"
        : requestedTheme === "system"
          ? "system"
          : "light";
  const googleOnly = mode === "security-google";
  const secondAccount = account === "second";
  const withMedia = media === "1" && !secondAccount;
  const user = {
    id: secondAccount ? "user-b" : "user-a",
    name: secondAccount ? "Nora Sør" : "Anna Nord",
    email: secondAccount ? "nora@example.invalid" : "anna@example.invalid",
    emailVerified: true,
    createdAt: new Date("2026-10-01"),
    deletionRequestedAt: null,
    bio: secondAccount ? null : "A reading room",
    profilePhotoId: withMedia ? "owned-profile-image" : null,
    profileCoverId: withMedia ? "owned-profile-image" : null,
    updatesReadAt: null,
    preferredLocale: locale,
    preferredTheme: theme as "light" | "dark" | "system",
    showRenderUpdates: true,
    showCreditUpdates: true,
    guidanceDismissed: false,
    billingAgreements: [],
    accounts: [{ providerId: googleOnly ? "google" : "credential" }],
  };
  const space = {
    name: secondAccount ? "Nora Studio" : "Anna Studio",
    assets: withMedia
      ? [
          {
            id: "owned-profile-image",
            projectId: "reading-room",
            createdAt: new Date("2026-11-29T10:00:00Z"),
            mimeType: "image/png",
            project: { name: "Reading room" },
          },
        ]
      : [],
    projects: withMedia
      ? [
          {
            id: "reading-room",
            name: "Reading room",
            updatedAt: new Date("2026-11-29T10:00:00Z"),
            assets: [{ id: "owned-profile-image", versions: [{ version: 1 }] }],
          },
        ]
      : [],
    jobs: [],
  };
  return (
    <main>
      {mode === "billing" ? (
        <BillingAccount locale={locale} wallet={false} />
      ) : mode === "security" || googleOnly ? (
        <AccountScreen
          locale={locale}
          enabled
          initialName={user.name}
          initialEmail={user.email}
          emailVerified={user.emailVerified}
          hasPassword={!googleOnly}
          googleLink={googleOnly ? "linked" : "available"}
        />
      ) : (
        <PersonalWorkspace
          user={user}
          locale={locale}
          space={space}
          balance={{
            test: null,
            paid: { available: 0, used: 0, allocated: 0, held: 0 },
          }}
          profile={mode === "profile"}
        />
      )}
    </main>
  );
}
