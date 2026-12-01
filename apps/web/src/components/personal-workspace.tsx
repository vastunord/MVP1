"use client";
import type { personalAllowance } from "@/server/personal-account";
type Balance = Awaited<ReturnType<typeof personalAllowance>>;

export function resultHref(projectId: string, jobId: string) {
  return (
    "/app/renders?" + new URLSearchParams({ project: projectId, render: jobId })
  );
}
export function stateLabel(s: string, en: boolean) {
  const labels: Record<string, [string, string]> = {
    QUEUED: ["I kø", "Queued"],
    RUNNING: ["Pågår", "Running"],
    SUCCEEDED: ["Fullført", "Completed"],
    FAILED: ["Mislyktes", "Failed"],
    CANCELLED: ["Avbrutt", "Cancelled"],
  };
  return labels[s]?.[en ? 1 : 0] ?? s;
}
export function AllowanceSummary({
  balance,
  en,
}: {
  balance: Balance;
  en: boolean;
}) {
  return (
    <div className="ac-balances">
      {[
        {
          label: en ? "Purchased allowance" : "Kjøpt kvote",
          row: balance.paid,
        },
        ...(balance.test
          ? [
              {
                label: en ? "Authorized test allowance" : "Godkjent testkvote",
                row: balance.test,
              },
            ]
          : []),
      ].map(({ label, row }) => (
        <section className="ac-card" key={label}>
          <h3>{label}</h3>
          <strong className="ac-number">{row.available}</strong>{" "}
          {en ? "available" : "tilgjengelig"}
          <p>
            {row.allocated} {en ? "allocated" : "tildelt"} · {row.used}{" "}
            {en ? "used" : "brukt"} · {row.held} {en ? "held" : "reservert"}
          </p>
          {"expires" in row && (
            <small>
              {en ? "Expires" : "Utløper"}{" "}
              {new Date(row.expires as Date).toLocaleString(
                en ? "en-GB" : "nb-NO",
                { timeZone: "Europe/Oslo" },
              )}
            </small>
          )}
        </section>
      ))}
    </div>
  );
}
