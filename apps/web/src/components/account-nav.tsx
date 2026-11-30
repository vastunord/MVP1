"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { findTool } from "@vastunord/contracts/tools";
import type { personalAllowance } from "@/server/personal-account";
import { resultHref, stateLabel } from "./personal-workspace";

export function AccountNav({ en }: { en: boolean }) {
  const pathname = usePathname();
  const [balance, setBalance] = useState<Awaited<
    ReturnType<typeof personalAllowance>
  > | null>();
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const r = await fetch("/api/account/workspace", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!r.ok) throw Error();
        const d = await r.json();
        if (!Number.isSafeInteger(d?.paid?.available) ||
            (d.test != null && !Number.isSafeInteger(d.test.available))) throw Error();
        if (!controller.signal.aborted) setBalance(d);
      } catch {
        if (!controller.signal.aborted) setBalance(null);
      }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("vn-account-activity", refresh);
    return () => {
      controller.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("vn-account-activity", refresh);
    };
  }, []);
  return (
    <nav
      className="ac-links ac-nav"
      aria-label={en ? "Personal account" : "Personlig konto"}
    >
      <Link
        href="/app/credits"
        aria-current={pathname === "/app/credits" ? "page" : undefined}
      >
        {balance
          ? (balance.test
              ? balance.test.available + " " + (en ? "test" : "test") + " · "
              : "") +
            balance.paid.available +
            " " +
            (en ? "purchased" : "kjøpt")
          : balance === null
            ? en
              ? "Wallet unavailable"
              : "Saldo utilgjengelig"
            : en
              ? "Wallet …"
              : "Kreditter …"}
      </Link>
      <Link
        href="/app/billing"
        aria-current={pathname === "/app/billing" ? "page" : undefined}
      >
        {en ? "Billing" : "Fakturering"}
      </Link>
      <Link href="/app/dashboard#updates">{en ? "Updates" : "Varsler"}</Link>
      <Link
        href="/app/profile"
        aria-current={pathname === "/app/profile" ? "page" : undefined}
      >
        {en ? "Profile" : "Profil"}
      </Link>
    </nav>
  );
}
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
