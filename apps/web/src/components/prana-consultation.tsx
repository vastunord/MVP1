"use client";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { Locale } from "@/lib/i18n";
import {
  conversationHistory,
  finishPranaExchange,
  pranaConversationLimits,
  startPranaExchange,
  type PranaExchange,
} from "@/lib/prana-conversation";

class ConsultationFailure extends Error {}

export function PranaConsultation({
  locale,
  enabled,
  renderOnly = false,
}: {
  locale: Locale;
  enabled: boolean;
  renderOnly?:boolean;
}) {
  const en = locale === "en";
  const id = useId();
  const pending = useRef<{ controller: AbortController; id: string } | null>(
    null,
  );
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const followNewest = useRef(true);
  const nextId = useRef(0);
  const conversationId = useRef("");
  const [question, setQuestion] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [exchanges, setExchanges] = useState<PranaExchange[]>([]);
  const hasContext = exchanges.some(
    (exchange) => exchange.state === "answered",
  );
  useEffect(
    () => () => {
      pending.current?.controller.abort();
      pending.current = null;
    },
    [],
  );
  useEffect(() => {
    if (followNewest.current && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [exchanges]);

  function stop() {
    const active = pending.current;
    if (!active) return;
    active.controller.abort();
    pending.current = null;
    setBusy(false);
    setExchanges((current) =>
      finishPranaExchange(current, active.id, { state: "cancelled" }),
    );
    input.current?.focus();
  }

  async function sendQuestion(text: string, retryId?: string) {
    const history = conversationHistory(exchanges, {
      question: text.trim(),
      language: locale,
    });
    if (
      pending.current ||
      !enabled ||
      text.trim().length < (history.length ? 1 : 3)
    )
      return;
    const controller = new AbortController();
    const exchangeId = retryId ?? `${id}-${++nextId.current}`;
    pending.current = { controller, id: exchangeId };
    followNewest.current = true;
    setBusy(true);
    if (!retryId) setQuestion("");
    setExchanges((current) =>
      startPranaExchange(current, exchangeId, text.trim()),
    );
    try {
      conversationId.current ||= crypto.randomUUID();
      const response = await fetch("/api/prana", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: text.trim(),
          language: locale,
          history,
          conversationId:conversationId.current,
        }),
        signal: controller.signal,
      });
      if (
        controller.signal.aborted ||
        pending.current?.controller !== controller
      )
        return;
      if (response.status === 401 || response.status === 403)
        throw new ConsultationFailure(
          en
            ? "Open Prāṇa on the VastuNord website and try again."
            : "Åpne Prāṇa på nettstedet til VastuNord og prøv igjen.",
        );
      if (response.status === 429) {
        const limit = await response.json().catch(() => null);
        if (limit?.reason === "consultation_allowance")
          throw new ConsultationFailure(en
            ? "The current consultation allowance is unavailable. Quick Tips are still open."
            : "Den gjeldende samtalekvoten er utilgjengelig. Du kan fortsatt lese Quick Tips.");
        throw new ConsultationFailure(
          en
            ? "Prāṇa is at capacity. Try again shortly or explore Quick Tips."
            : "Prāṇa har stor pågang. Prøv igjen snart, eller utforsk Quick Tips.",
        );
      }
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (
        controller.signal.aborted ||
        pending.current?.controller !== controller
      )
        return;
      if (
        typeof data.answer !== "string" ||
        !data.answer.trim() ||
        data.answer.length > pranaConversationLimits.answerCharacters
      )
        throw new Error();
      setExchanges((current) =>
        finishPranaExchange(current, exchangeId, {
          state: "answered",
          answer: data.answer,
          reading: typeof data.reading?.title === "string" && /^(?:\/en)?\/resources\/(?:design-trends|choosing-the-right-interior-style)$/.test(data.reading.href) ? data.reading : undefined,
        }),
      );
    } catch (error) {
      if (
        !controller.signal.aborted &&
        pending.current?.controller === controller
      ) {
        setExchanges((current) =>
          finishPranaExchange(current, exchangeId, {
            state: "failed",
            error:
              error instanceof ConsultationFailure
                ? error.message
                : en
                  ? "Prāṇa couldn’t answer this time. Please try again later."
                  : "Prāṇa kunne ikke svare denne gangen. Prøv igjen senere.",
          }),
        );
      }
    } finally {
      if (pending.current?.controller === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void sendQuestion(question);
  }

  function restart() {
    if (!window.confirm(en ? "Clear this conversation and start again?" : "Tømme denne samtalen og starte på nytt?")) return;
    stop();
    setCopyStatus("");
    conversationId.current="";
    setExchanges([]);
    setQuestion("");
    input.current?.focus();
  }

  return (
    <div className="prana-conversation">
      <p className="prana-intro">
        {en
          ? "Describe your space in words. Prāṇa sees only the text you send here."
          : "Beskriv rommet med egne ord. Prāṇa ser bare teksten du sender her."}
      </p>
      {enabled ? (
        <>
          {!exchanges.length && <div className="prana-starters">
            {(en ? ["How can I brighten a narrow hall?", "Which finishes suit an oak floor?", "How should I arrange a small living room?"] : ["Hvordan kan jeg lysne en smal gang?", "Hvilke overflater passer til eikegulv?", "Hvordan kan jeg møblere en liten stue?"]).map(starter => <button key={starter} type="button" onClick={() => {setQuestion(starter); input.current?.focus();}}>{starter}</button>)}
          </div>}
          {exchanges.length > 0 && (
            <div className="prana-conversation-tools">
              <span>{en ? "Your conversation" : "Din samtale"}</span>
              <button type="button" aria-label={en ? "Copy conversation" : "Kopier samtalen"} title={en ? "Copy conversation" : "Kopier samtalen"} className="prana-text-link" onClick={async () => {
                try {
                  await navigator.clipboard.writeText(exchanges.map(turn => [turn.question, turn.answer].filter(Boolean).join("\n")).join("\n\n"));
                  setCopyStatus(en ? "Copied." : "Kopiert.");
                } catch { setCopyStatus(en ? "Select the conversation text to copy it." : "Marker samtaleteksten for å kopiere den."); }
              }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 6V3H4v13h2"/></svg></button>
              <span role="status">{copyStatus}</span>
              <button
                type="button"
                className="prana-text-link"
                aria-label={en ? "New conversation" : "Ny samtale"} title={en ? "New conversation" : "Ny samtale"} onClick={restart}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" aria-hidden="true"><path d="M18 13v7H4V6h8m1 7 7-7-2-2-7 7-1 4z"/></svg>
              </button>
              <button type="button" className="prana-text-link" onClick={() => {
                const turn = exchanges.filter(item => item.state === "answered").at(-1);
                if (!turn) return;
                try {
                  sessionStorage.setItem("vn:prana-support-draft:v1", JSON.stringify({text:[turn.question,turn.answer].filter(Boolean).join("\n").slice(0,3600),createdAt:Date.now()}));
                  window.location.assign((en ? "/en" : "") + "/contact?topic=support&source=prana#contact-form");
                } catch {setCopyStatus(en ? "Copy the exchange into the contact form instead." : "Kopier samtalen til kontaktskjemaet.");}
              }} disabled={!hasContext}>{en ? "Review last reply with support" : "Ta siste svar til kundestøtte"}</button>
            </div>
          )}
          <div
            ref={log}
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            aria-label={en ? "Conversation with Prāṇa" : "Samtale med Prāṇa"}
            className="prana-conversation-log"
            tabIndex={exchanges.length ? 0 : undefined}
            onScroll={(event) => {
              const element = event.currentTarget;
              followNewest.current =
                element.scrollHeight -
                  element.scrollTop -
                  element.clientHeight <
                40;
            }}
          >
            {exchanges.map((exchange, index) => (
              <div className="prana-exchange" key={exchange.id}>
                <div className="prana-message prana-message-user">
                  <span className="prana-message-author">
                    {en ? "You" : "Du"}
                  </span>
                  <p>{exchange.question}</p>
                </div>
                <div className="prana-message prana-message-assistant">
                  <span className="prana-message-author">Prāṇa</span>
                  {exchange.state === "answered" ? (
                    <><p>{exchange.answer}</p>{!renderOnly && exchange.reading && <a href={exchange.reading.href}>{en ? "Related reading" : "Les videre"} · {exchange.reading.title}</a>}</>
                  ) : exchange.state === "pending" ? (
                    <p className="prana-thinking">
                      {en ? "Thinking…" : "Tenker …"}
                    </p>
                  ) : (
                    <p>
                      {exchange.state === "cancelled"
                        ? en
                          ? "Response stopped."
                          : "Svaret ble stoppet."
                        : exchange.error}
                    </p>
                  )}
                  {(exchange.state === "failed" ||
                    exchange.state === "cancelled") &&
                    index === exchanges.length - 1 && (
                      <button
                        className="prana-text-link"
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void sendQuestion(exchange.question, exchange.id)
                        }
                      >
                        {en ? "Retry this question" : "Prøv spørsmålet igjen"}
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={submit} className="prana-question">
            <label htmlFor={id}>
              {hasContext
                ? en
                  ? "Continue the conversation"
                  : "Fortsett samtalen"
                : en
                  ? "Your question"
                  : "Ditt spørsmål"}
            </label>
            <textarea
              ref={input}
              id={id}
              required
              minLength={hasContext ? 1 : 3}
              maxLength={pranaConversationLimits.questionCharacters}
              rows={3}
              aria-describedby={id + "-privacy"}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
                  event.preventDefault();
                  if (!busy && question.trim().length >= (hasContext ? 1 : 3)) event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={
                hasContext
                  ? en
                    ? "Tell Prāṇa a little more, or ask a follow-up…"
                    : "Fortell Prāṇa litt mer, eller still et oppfølgingsspørsmål …"
                  : en
                    ? "How can I bring daylight into a narrow hall?"
                    : "Hvordan kan jeg få mer dagslys inn i en smal gang?"
              }
            />
            <div className="prana-composer-actions">
              <button
                className="prana-action"
                type="submit"
                disabled={busy || question.trim().length < (hasContext ? 1 : 3)}
              >
                <span>
                  {busy
                    ? en
                      ? "Thinking…"
                      : "Tenker …"
                    : hasContext
                      ? en
                        ? "Send follow-up"
                        : "Send oppfølgingsspørsmål"
                      : en
                        ? "Ask Prāṇa"
                        : "Spør Prāṇa"}
                </span>
                <span aria-hidden="true">↗</span>
              </button>
              {busy && (
                <button
                  className="prana-text-link"
                  type="button"
                  onClick={stop}
                >
                  {en ? "Stop" : "Stopp"}
                </button>
              )}
            </div>
            <small id={id + "-privacy"}>
              {en
                ? "Your question and up to three recent exchanges go to Groq for context. Closing this panel clears its chat history. Leave out addresses and personal details."
                : "Spørsmålet og opptil tre nylige utvekslinger sendes til Groq for sammenheng. Samtalehistorikken tømmes når du lukker panelet. Utelat adresser og personopplysninger."}
            </small>
          </form>
        </>
      ) : (
        <p>
          {en
            ? "Live answers are currently unavailable. Quick Tips is open below."
            : "Direktesvar er ikke tilgjengelige nå. Du finner Quick Tips nedenfor."}
        </p>
      )}
    </div>
  );
}
