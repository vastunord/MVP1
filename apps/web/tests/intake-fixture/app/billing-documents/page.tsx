import Link from "next/link";
import {
  renderBillingDocument,
  renderBillingNotification,
} from "@/lib/billing-document";
import { billingDocumentPreview } from "../../../fixtures/billing-document-preview";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;
  const view =
    params.view === "receipt" || params.view === "invoice"
      ? params.view
      : "email";
  const locale = params.lang === "nb" ? "nb-NO" : "en";
  const width = ["320", "390", "768"].includes(params.width) ? Number(params.width) : undefined;
  const document = { ...billingDocumentPreview, locale } as const;
  const rendered =
    view === "email"
      ? renderBillingNotification(document).html
      : renderBillingDocument(document, view);
  const html = rendered.replaceAll(
    "https://vastunord-web.vercel.app/brand/",
    "/brand/",
  );
  return (
    <main style={{ padding: "24px", maxWidth: "1100px", margin: "0 auto" }}>
      <h1 style={{ fontSize: "24px" }}>VastuNord billing document preview</h1>
      <p>
        Confirmed seller identity. Illustrative customer, amount and references.
        Nothing issued or sent.
      </p>
      <nav
        aria-label="Document preview"
        style={{
          display: "flex",
          gap: "18px",
          margin: "20px 0",
          flexWrap: "wrap",
        }}
      >
        {(["email", "receipt", "invoice"] as const).map((value) => (
          <Link
            key={value}
            aria-current={view === value ? "page" : undefined}
            href={
              "/billing-documents?" +
              new URLSearchParams({
                view: value,
                lang: params.lang === "nb" ? "nb" : "en",
              })
            }
          >
            {value}
          </Link>
        ))}
        <Link
          href={
            "/billing-documents?" +
            new URLSearchParams({ view, lang: locale === "en" ? "nb" : "en" })
          }
        >
          {locale === "en" ? "Norsk" : "English"}
        </Link>
      </nav>
      <iframe
        title={"VastuNord " + view + " preview - not issued"}
        sandbox="allow-same-origin"
        srcDoc={html}
        style={{
          display: "block",
          width: width ?? "100%",
          maxWidth: "100%",
          minHeight: "1200px",
          border: "1px solid #cbd5d6",
          borderRadius: "12px",
          background: "white",
        }}
      />
    </main>
  );
}
