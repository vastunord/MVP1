"use client";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { renderConsentVersion } from "@/lib/render-processing-consent";

export function usePromptImprovement(value: string, change: (value: string) => void, locale: Locale, enabled: boolean, limit: number, applyInline = false) {
  const en = locale === "en";
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const [proposal, setProposal] = useState("");
  const [previous, setPrevious] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function improve() {
    if (!enabled || busy || controller.current || !value.trim()) return;
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setMessage("");
    setProposal("");
    try {
      const response = await fetch("/api/studio/improve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: value.trim(), language: locale, permission:renderConsentVersion }),
        signal: request.signal,
      });
      if (request.signal.aborted) return;
      if (response.status === 422) {
        const result = await response.json();
        if (request.signal.aborted) return;
        setMessage(
          typeof result.answer === "string"
            ? result.answer
            : en
              ? "Describe a design change."
              : "Beskriv en designendring.",
        );
        return;
      }
      if (response.status === 429) {
        setMessage(en?"Prana has reached its current allowance. Your draft is still here.":"Prana har nådd sin kvote. Utkastet ditt er bevart.");
        return;
      }
      if (!response.ok) throw Error();
      const result = await response.json();
      if (request.signal.aborted) return;
      if (
        typeof result.answer !== "string" ||
        !result.answer.trim() ||
        result.answer.length > limit
      )
        throw Error();
      if (applyInline) {
        setPrevious(value);
        change(result.answer.trim());
      } else {
        setProposal(result.answer.trim());
      }
    } catch {
      if (!request.signal.aborted)
        setMessage(
          en
            ? "Prompt improvement is unavailable. Your text is saved in the editor."
            : "Tekstforbedring er utilgjengelig. Teksten din ligger fortsatt i feltet.",
        );
    } finally {
      if (!request.signal.aborted) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  function edit(next: string) {
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    setProposal("");
    setMessage("");
    setPrevious(null);
    change(next);
  }
  function accept() {
    setPrevious(value);
    change(proposal);
    setProposal("");
  }
  function undo() {
    if (previous !== null) edit(previous);
  }
  return { improve, edit, accept, undo, dismiss: () => setProposal(""), canUndo: previous !== null, busy, proposal, message };
}
