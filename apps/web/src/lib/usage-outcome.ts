type UsageEntry = { source: string; state: string; settlement: string | null };

export function usageOutcome(row: UsageEntry) {
  if (row.source === "ACCEPTANCE") {
    if (row.settlement === "RESERVED" || row.settlement === "UNCERTAIN") return "held";
    if (row.settlement === "SETTLED" || row.settlement === "REFUNDED") return "used";
    return "unknown";
  }
  if (row.source === "PAID") {
    if (row.state === "QUEUED" || row.state === "RUNNING") return "held";
    if (row.state === "SUCCEEDED") return "used";
    if (row.state === "FAILED" || row.state === "CANCELLED") return "released";
  }
  return "unknown";
}
