import { MyStudio } from "../../../../src/components/my-studio";
import "../../../../src/app/globals.css";
import "../../../../src/app/glass.css";

export default async function Fixture({
  searchParams,
}: {
  searchParams: Promise<{ no?: string; dark?: string; other?: string }>;
}) {
  const params = await searchParams;
  return (
    <main
      data-theme={params.dark ? "dark" : "light"}
      style={{ padding: 16, background: "var(--bg)" }}
    >
      <MyStudio
        locale={params.no ? "nb-NO" : "en"}
        accountId={params.other ? "fixture-b" : "fixture-a"}
      />
    </main>
  );
}
