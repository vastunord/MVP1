"use client";
import { usePromptImprovement } from "./use-prompt-improvement";
import type { Locale } from "@/lib/i18n";
import { useState } from "react";

export function StudioPrompt({
  value,
  change,
  locale,
  enabled,
  label,
  help,
  limit = 4000,
  showImprove = true,
}: {
  value: string;
  change: (v: string) => void;
  locale: Locale;
  enabled: boolean;
  label: string;
  help: string;
  limit?: number;
  showImprove?: boolean;
}) {
  const en = locale === "en";
  const [allowedBrief,setAllowedBrief]=useState<string|null>(null);
  const allowed=allowedBrief===value;
  const { improve, edit, accept, undo, dismiss, canUndo, busy, proposal, message } =
    usePromptImprovement(value, change, locale, enabled, limit);
  return (
    <div className="studio-prompt">
      <label className="studio-kicker" htmlFor="prompt">
        {label}
      </label>
      <p className="inspector-help">{help}</p>
      <textarea
        id="prompt"
        maxLength={limit}
        value={value}
        rows={3}
        onChange={(e) => edit(e.target.value)}
      />
      <div className="prompt-tools">
        {showImprove && <label>
          <input type="checkbox" checked={allowed} onChange={event=>setAllowedBrief(event.target.checked ? value : null)}/>
          {en ? "Allow Prāṇa to send this brief for text refinement." : "Tillat at Prāṇa sender denne beskrivelsen til tekstforbedring."}
        </label>}
        {showImprove && <button
          type="button"
          disabled={!enabled || !allowed || !value.trim() || busy}
          onClick={improve}
        >
          {busy
            ? en
              ? "Improving…"
              : "Forbedrer …"
            : en
              ? "Improve with Prāṇa"
              : "Forbedre med Prāṇa"}
        </button>}
        <small>{value.length} / {limit}</small>
      </div>
      {proposal && (
        <div className="prompt-proposal" role="status">
          <p>{proposal}</p>
          <button
            type="button"
            onClick={accept}
          >
            {en ? "Use suggestion" : "Bruk forslaget"}
          </button>
          <button type="button" onClick={dismiss}>
            {en ? "Keep my text" : "Behold min tekst"}
          </button>
        </div>
      )}
      {canUndo && <button type="button" onClick={undo}>{en ? "Undo suggestion" : "Angre forslag"}</button>}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
