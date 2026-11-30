"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { usageHistory } from "@/server/personal-account";
import { usageOutcome } from "@/lib/usage-outcome";

type Entry = Awaited<ReturnType<typeof usageHistory>>["rows"][number];
export function RenderUsageNote({ jobId, en }: { jobId: string; en: boolean }) {
  const [result, setResult] = useState<{ jobId: string; row: Entry | null }>();
  const entry = result?.jobId === jobId ? result.row : null;
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/account/usage?jobId=" + encodeURIComponent(jobId), {cache: "no-store", signal: controller.signal});
        if (!response.ok) throw Error();
        const data: {row: Entry | null} = await response.json();
        if (!controller.signal.aborted) setResult({jobId, row: data.row?.jobId === jobId ? data.row : null});
      } catch {
        if (!controller.signal.aborted) setResult({jobId, row: null});
      }
    }
    void load();
    return () => controller.abort();
  }, [jobId]);
  if (entry?.source === "NONCOMMERCIAL") {
    return <p>{en ? "Covered by Vastu Nord · 0 personal units used" : "Dekket av Vastu Nord · 0 personlige enheter brukt"}</p>;
  }
  const outcome = entry && usageOutcome(entry);
  const label = entry?.source === "ACCEPTANCE" ? (en ? "Test allowance" : "Testkvote") : (en ? "Purchased allowance" : "Kjøpt kvote");
  return <p>{entry && <>{label} · {outcome === "used" ? (en ? "1 used" : "1 brukt") : outcome === "held" ? (en ? "1 held" : "1 reservert") : outcome === "released" ? (en ? "1 released" : "1 frigitt") : (en ? "Awaiting confirmation" : "Avventer avklaring")}. </>}
    <Link href="/app/credits">{en ? "See allowance activity" : "Se kvoteaktivitet"}</Link></p>;
}
