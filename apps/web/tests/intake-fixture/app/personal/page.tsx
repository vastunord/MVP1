import { notFound } from "next/navigation";
import { AccountScreen } from "@/components/project-screens";
import "@/app/globals.css";
import "@/app/glass.css";

export default async function Page({ searchParams }: {
  searchParams: Promise<Record<string, string>>;
}) {
  const { mode, lang } = await searchParams;
  if (mode !== "security" && mode !== "security-google") notFound();
  const googleOnly = mode === "security-google";
  return <main><AccountScreen
    locale={lang === "en" ? "en" : "nb-NO"}
    enabled
    initialName="Anna Nord"
    initialEmail="anna@example.invalid"
    emailVerified
    hasPassword={!googleOnly}
    googleLink={googleOnly ? "linked" : "available"}
  /></main>;
}
