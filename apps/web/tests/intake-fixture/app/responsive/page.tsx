import Link from "next/link";
import "@/app/globals.css";

const modes = ["profile", "dashboard", "security", "security-google", "studio"] as const;

export default async function ResponsiveFixture({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;
  const mode = modes.find((value) => value === params.mode) ?? "profile";
  const theme = params.theme === "dark" ? "dark" : "light";
  const lang = params.lang === "nb" ? "nb" : "en";
  const tool = params.tool ?? "room-reimagination";
  const width = [320, 390, 768, 1280].includes(Number(params.width)) ? Number(params.width) : 390;
  const query = new URLSearchParams({ mode, theme, lang, tool });
  return (
    <main
      style={{
        padding: "24px",
        display: "grid",
        gap: "16px",
        justifyItems: "start",
      }}
    >
      <h1 style={{ fontSize: "22px", maxWidth: "none", margin: 0 }}>
        Local layout fixture
      </h1>
      <p style={{ margin: 0 }}>
        {width} × 844 CSS pixels · synthetic content · no Production actions
      </p>
      <nav
        aria-label="Fixture screen"
        style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}
      >
        {modes.map((value) => (
          <Link
            key={value}
            href={
              "/responsive?" + new URLSearchParams({ mode: value, theme, lang })
            }
            aria-current={mode === value ? "page" : undefined}
          >
            {value}
          </Link>
        ))}
        <Link
          href={
            "/responsive?" +
            new URLSearchParams({
              mode,
              theme: theme === "dark" ? "light" : "dark",
              lang,
            })
          }
        >
          {theme === "dark" ? "Light theme" : "Dark theme"}
        </Link>
        <Link
          href={
            "/responsive?" +
            new URLSearchParams({
              mode,
              theme,
              lang: lang === "en" ? "nb" : "en",
            })
          }
        >
          {lang === "en" ? "Norsk" : "English"}
        </Link>
      </nav>
      <iframe
        title={"Responsive " + mode + " fixture"}
        src={(mode === "studio" ? "/studio?" : "/personal?") + query}
        width={width}
        height={844}
        style={{
          display: "block",
          boxSizing: "content-box",
          border: "1px solid var(--border)",
          maxWidth: "none",
          borderRadius: "12px",
        }}
      />
    </main>
  );
}
