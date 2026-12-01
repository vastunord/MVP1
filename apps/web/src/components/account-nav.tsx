"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { findTool } from "@vastunord/contracts/tools";
import { resultHref, stateLabel } from "./personal-workspace";

export function OwnedSearch({
  query,
  en,
  onChoose,
}: {
  query: string;
  en: boolean;
  onChoose?: () => void;
}) {
  const term = query.trim();
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{
    term: string;
    items: { id: string; url: string; label: string }[] | null;
  }>();
  useEffect(() => {
    if (term.length < 2 || term.length > 100) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(
          "/api/account/workspace?q=" + encodeURIComponent(term),
          { signal: controller.signal, cache: "no-store" },
        );
        if (!r.ok) throw Error();
        const d = (await r.json()) as {
          projects: { id: string; name: string }[];
          jobs: {
            id: string;
            toolId: string;
            state: string;
            projectId: string;
            project: { name: string };
          }[];
        };
        const items = [
          ...d.projects.map((p) => ({
            id: "p" + p.id,
            url: "/app/projects/" + p.id,
            label: p.name,
          })),
          ...d.jobs.map((j) => ({
            id: "j" + j.id,
            url:
              j.state === "SUCCEEDED"
                ? resultHref(j.projectId, j.id)
                : "/app/projects/" + j.projectId,
            label:
              j.project.name +
              " · " +
              (findTool(j.toolId)?.name ?? j.toolId) +
              " · " +
              stateLabel(j.state, en),
          })),
        ];
        if (!controller.signal.aborted) setResult({ term, items });
      } catch {
        if (!controller.signal.aborted) setResult({ term, items: null });
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, en, retry]);
  if (term.length < 2 || term.length > 100) return null;
  return (
    <section>
      <h3>{en ? "Your work" : "Ditt arbeid"}</h3>
      {result?.term !== term ? (
        <p role="status">{en ? "Searching your projects and renders…" : "Søker i prosjektene og bildene dine…"}</p>
      ) : result.items === null ? (
        <p role="status">
          {en ? "Could not search your work." : "Kunne ikke søke i arbeidet ditt."}{" "}
          <button type="button" onClick={() => { setResult(undefined); setRetry(n => n + 1); }}>{en ? "Try again" : "Prøv igjen"}</button>
        </p>
      ) : result.items.length === 0 ? (
        <p>{en ? "No matching work." : "Ingen treff i arbeidet ditt."}</p>
      ) : (
        result.items.map((i) => (
          <Link className="ac-row" key={i.id} href={i.url} onClick={onChoose}>
            {i.label}
          </Link>
        ))
      )}
    </section>
  );
}
