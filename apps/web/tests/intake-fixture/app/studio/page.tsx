import Link from "next/link";
import { tools } from "@vastunord/contracts/tools";
import { Editor } from "@/components/editor";

export default async function StudioFixture({ searchParams }: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;
  const tool = tools.find((item) => item.id === params.tool) ?? tools[0];
  const locale = params.lang === "en" ? "en" : "nb-NO";
  const theme = params.theme === "dark" ? "dark" : "light";
  return <main style={{ padding: "12px", maxWidth: "1600px", margin: "auto" }}>
    <details style={{ marginBottom: "16px" }}>
      <summary>Local Studio fixture · 17 tools</summary>
      <nav aria-label="Fixture tool" style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
        {tools.map((item) => <Link key={item.id} href={"/studio?" + new URLSearchParams({ tool: item.id, lang: locale === "en" ? "en" : "nb", theme })}>{item.name}</Link>)}
      </nav>
    </details>
    <Editor key={tool.id} tool={tool} locale={locale} uploadsEnabled={false} renderEnabled={false} submissionEnabled={false} improveEnabled={false} />
  </main>;
}
