import { findTool } from "@vastunord/contracts/tools";
import { Editor } from "@/components/editor";
import { StudioShell } from "@/components/workspace";
import { Header } from "@/components/header";

export default async function FundedEditorFixture({searchParams}: {searchParams: Promise<{gate?: string}>}) {
  const value = (await searchParams).gate;
  const gate = value === "service" || value === "expired" || value === "held" || value === "empty" || value === "shared-capacity" ? value : undefined;
  const signedIn = value !== "anonymous";
  const userId = signedIn ? "fixture-owner" : undefined;
  return <>
    <Header locale="en" theme="light" workspace authReady signedIn={signedIn}/>
    <StudioShell userId={userId} locale="en">
      <Editor userId={userId} tool={findTool("room-reimagination")!} locale="en" uploadsEnabled={signedIn} renderEnabled={signedIn}
        submissionEnabled={signedIn && !gate} submissionGate={gate} fundingSource={gate ? undefined : value === "sponsored" ? "noncommercial" : "acceptance"}
        loginUrl={signedIn ? undefined : "/en/login?returnTo=%2Fapp%2Ftools%2Froom-reimagination"} availableUnits={gate ? undefined : 5} improveEnabled={false}/>
    </StudioShell>
  </>;
}
