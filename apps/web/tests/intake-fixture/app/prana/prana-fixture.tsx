"use client";
import { useState } from "react";
import { PranaPanel } from "@/components/prana-panel";
import type { Locale } from "@/lib/i18n";
import "@/components/visitor-overlays.css";

export function PranaFixture({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(true);
  return (
    <main style={{ minHeight: "150vh", padding: "24px" }}>
      <h1 style={{ fontSize: "24px" }}>Local Prāṇa fixture</h1>
      <p>
        Synthetic replies only. No provider request, account action or charge.
      </p>
      <p>
        Use “fixture-error” for failure, “fixture-slow” for a delayed answer.
      </p>
      <button
        className="vn-dock-button vn-prana-dock"
        onClick={() => setOpen(true)}
      >
        Open Prāṇa
      </button>
      {open && (
        <aside
          role="dialog"
          aria-label="VastuNord Prāṇa"
          className="vn-visitor-dialog vn-prana-dialog"
        >
          <header className="vn-panel-heading">
            <h2>VastuNord Prāṇa</h2>
            <button
              className="vn-panel-close"
              aria-label="Close Prāṇa"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </header>
          <PranaPanel locale={locale} enabled />
        </aside>
      )}
    </main>
  );
}
