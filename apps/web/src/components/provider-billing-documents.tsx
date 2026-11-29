"use client";

import { useState } from "react";
import type { Locale } from "@/lib/i18n";
import { providerBillingDocuments, type ProviderBillingDocuments } from "@/lib/provider-billing-documents";

export function ProviderDocumentLinks({ documents, locale, test = false }: { documents: ProviderBillingDocuments; locale: Locale; test?: boolean }) {
  const safe = providerBillingDocuments(documents), en = locale === "en";
  const labels = test
    ? { invoice: en ? "Test invoice" : "Testfaktura", invoicePdf: en ? "Test invoice PDF" : "Testfaktura PDF", receipt: en ? "Test receipt" : "Testkvittering" }
    : { invoice: en ? "Invoice" : "Faktura", invoicePdf: en ? "Invoice PDF" : "Faktura PDF", receipt: en ? "Receipt" : "Kvittering" };
  return <span>{(Object.keys(labels) as (keyof ProviderBillingDocuments)[]).map(kind => safe[kind] ? <span key={kind}> · <a href={safe[kind]} target="_blank" rel="nofollow noreferrer" referrerPolicy="no-referrer">{labels[kind]}</a></span> : null)}</span>;
}

export function BillingDocumentLookup({ chargeId, locale, legacyInvoice }: { chargeId: string; locale: Locale; legacyInvoice?: string | null }) {
  const [documents, setDocuments] = useState<ProviderBillingDocuments | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const en = locale === "en";
  async function load() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch("/api/billing/documents?charge=" + encodeURIComponent(chargeId), { cache: "no-store" });
      if (!response.ok) throw Error();
      const body = await response.json();
      if (body.mode !== "live" || !body.documents || typeof body.documents !== "object") throw Error();
      setDocuments(providerBillingDocuments(body.documents));
    } catch { setFailed(true); } finally { setBusy(false); }
  }
  return <span>
    <ProviderDocumentLinks documents={documents ?? providerBillingDocuments({ invoice: legacyInvoice })} locale={locale} />
    {documents === null && <> · <button type="button" disabled={busy} onClick={load}>{busy ? (en ? "Checking documents…" : "Kontrollerer dokumenter …") : (en ? "View documents" : "Vis dokumenter")}</button></>}
    {documents && !Object.keys(documents).length && <span role="status"> · {en ? "No provider documents are available for this payment." : "Ingen leverandørdokumenter er tilgjengelige for denne betalingen."}</span>}
    {failed && <span role="status"> · {en ? "Documents could not be verified. Try again." : "Dokumentene kunne ikke bekreftes. Prøv igjen."}</span>}
  </span>;
}
