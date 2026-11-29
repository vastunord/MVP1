import { PersonalWorkspace } from "@/components/personal-workspace";
import { BillingAccount } from "@/components/billing-account";
import "@/app/globals.css";
import "@/app/glass.css";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const { mode, lang, theme } = await searchParams,
    locale = lang === "en" ? "en" : "nb-NO";
  const user = {
    id: "user-a",
    name: "Anna Nord",
    email: "anna@example.invalid",
    emailVerified: true,
    createdAt: new Date("2026-10-01"),
    deletionRequestedAt: null,
    bio: "A reading room",
    profilePhotoId: null,
    profileCoverId: null,
    updatesReadAt: null,
    preferredLocale: locale,
    preferredTheme: theme,
    showRenderUpdates: true,
    showCreditUpdates: true,
    guidanceDismissed: false,
    billingAgreements: [],
    accounts: [{ providerId: "credential" }],
  };
  return (
    <main data-theme={theme}>
      {mode === "billing" ? (
        <BillingAccount locale={locale} wallet={false} />
      ) : (
        <PersonalWorkspace
          user={user}
          locale={locale}
          space={{ name: "Anna Studio", assets: [], projects: [], jobs: [] }}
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
