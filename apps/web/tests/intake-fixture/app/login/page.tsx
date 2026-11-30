import { AuthScreen } from "../../../../src/components/auth-screens";

export default async function LoginFixture({searchParams}: {searchParams: Promise<{mode?: string}>}) {
  return <AuthScreen mode={(await searchParams).mode === "signup" ? "signup" : "login"} locale="en" enabled providers={["google"]} />;
}
