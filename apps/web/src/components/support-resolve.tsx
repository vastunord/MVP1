"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ResolveEnquiry({ id, en }: { id: string; en: boolean }) {
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const router = useRouter();
  async function resolve() {
    setBusy(true); setFailed(false);
    try {
      const result = await fetch("/api/admin/support", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
      if (!result.ok) throw Error();
      router.refresh();
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }
  return <div><button disabled={busy} onClick={resolve}>{en ? "Mark resolved" : "Marker som løst"}</button>
    {failed && <p role="alert">{en ? "Update failed. Please retry." : "Lagring mislyktes. Prøv igjen."}</p>}</div>;
}
