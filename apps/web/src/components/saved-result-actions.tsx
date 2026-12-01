import Link from "next/link";
import "./saved-result.css";

export function SavedDownload({ href, english }: { href: string; english: boolean }) {
  return (
    <a className="saved-download" href={href + (href.includes("?") ? "&" : "?") + "attachment=1"}>
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
      </svg>
      {english ? "Download result" : "Last ned resultat"}
    </a>
  );
}

export function ResultWorkspaceLinks({
  english,
  toolId,
  projectId,
  sourceId,
}: {
  english: boolean;
  toolId: string;
  projectId: string;
  sourceId?: string | null;
}) {
  const query = new URLSearchParams({ project: projectId });
  if (sourceId) query.set("source", sourceId);
  return (
    <div className="saved-links">
      <a href={"/app/tools/" + encodeURIComponent(toolId) + "?" + query.toString() + "#desired-result"}>
        {english ? "Create another version" : "Lag en ny versjon"}
      </a>
      <Link href="/app/my-studio">{english ? "My Studio" : "Mitt Studio"}</Link>
    </div>
  );
}
