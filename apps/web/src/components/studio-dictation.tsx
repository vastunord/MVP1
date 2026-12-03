"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import "./studio-dictation.css";

type SpeechResult = ArrayLike<{ transcript: string }> & { isFinal?: boolean };
type Recognition = {
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<SpeechResult> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
};
type SpeechBrowser = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

const noticeDuration = 4_000;

function detach(recognition: Recognition) {
  recognition.onresult = recognition.onerror = recognition.onend = null;
}

function abort(recognition: Recognition) {
  detach(recognition);
  try { recognition.abort(); } catch { /* The browser may have already ended the session. */ }
}

export function StudioDictation({ en, append, compact = false, contact = false }: {
  en: boolean;
  append: (text: string) => void;
  compact?: boolean;
  contact?: boolean;
}) {
  const id = useId();
  const owner = useRef<HTMLDivElement>(null);
  const active = useRef<Recognition | null>(null);
  const stopping = useRef(false);
  const appendLatest = useRef(append);
  const noticeTimer = useRef<number | undefined>(undefined);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("");
  const stopped = en ? "Dictation stopped. You can keep typing." : "Dikteringen stoppet. Du kan fortsette å skrive.";
  const listeningLabel = en ? "Listening…" : "Lytter …";
  const startLabel = contact ? (en ? "Dictate message" : "Dikter melding") : compact
    ? (en ? "Use microphone" : "Bruk mikrofon") : (en ? "Dictate" : "Dikter");
  const label = listening ? (en ? "Stop dictation" : "Stopp diktering") : startLabel;
  const privacy = en ? "Your browser may send speech to its dictation service." : "Nettleseren kan sende tale til dikteringstjenesten.";

  useLayoutEffect(() => { appendLatest.current = append; }, [append]);
  useEffect(() => () => {
    window.clearTimeout(noticeTimer.current);
    const recognition = active.current;
    active.current = null;
    if (recognition) abort(recognition);
  }, []);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || (!notice && !active.current)) return;
      const area = owner.current?.closest("form, .home-brief-tools, .free-studio");
      const target = event.target;
      if (!(target instanceof Element) || !(area?.contains(target) || target === document.body)) return;
      const modal = document.querySelector("dialog:modal");
      if (modal && !modal.contains(owner.current)) return;
      event.preventDefault();
      event.stopPropagation();
      const recognition = active.current;
      active.current = null;
      if (recognition) abort(recognition);
      setListening(false);
      window.clearTimeout(noticeTimer.current);
      setNotice("");
    }
    document.addEventListener("keydown", escape, true);
    return () => document.removeEventListener("keydown", escape, true);
  }, [notice]);

  function showNotice(message: string) {
    window.clearTimeout(noticeTimer.current);
    setNotice(message);
    if (message) noticeTimer.current = window.setTimeout(() => setNotice(""), noticeDuration);
  }

  function cancel() {
    const recognition = active.current;
    if (!recognition) return;
    active.current = null;
    abort(recognition);
    setListening(false);
    showNotice(stopped);
  }

  function stop() {
    if (!active.current || stopping.current) return;
    stopping.current = true;
    try { active.current.stop(); } catch { cancel(); }
  }

  function start() {
    if (active.current) return;
    showNotice("");
    const browser = window as SpeechBrowser;
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Engine) {
      showNotice(en ? "Dictation is unavailable in this browser. You can keep typing." : "Diktering støttes ikke i denne nettleseren. Du kan fortsette å skrive.");
      return;
    }
    const unavailable = en ? "Microphone unavailable. You can keep typing." : "Mikrofonen er utilgjengelig. Du kan fortsette å skrive.";
    const denied = en ? "Microphone access was denied. You can keep typing." : "Mikrofontilgang ble avvist. Du kan fortsette å skrive.";
    let recognition: Recognition;
    try { recognition = new Engine(); } catch {
      showNotice(unavailable);
      return;
    }
    recognition.lang = en ? "en" : "nb-NO";
    active.current = recognition;
    stopping.current = false;
    let transcript = "";
    function finish(status: string, keepTranscript = false) {
      if (active.current !== recognition) return;
      active.current = null;
      detach(recognition);
      setListening(false);
      showNotice(status);
      if (keepTranscript && transcript) appendLatest.current(transcript);
    }
    recognition.onresult = ({ results }) => {
      if (active.current !== recognition) return;
      transcript = Array.from(results)
        .filter(result => result.isFinal !== false)
        .map(result => result[0]?.transcript)
        .filter(Boolean).join(" ").trim();
    };
    recognition.onerror = ({ error }) => finish(
      error === "not-allowed" || error === "service-not-allowed" ? denied :
        error === "aborted" || error === "no-speech" ? stopped : unavailable,
    );
    recognition.onend = () => finish(stopped, true);
    setListening(true);
    try { recognition.start(); }
    catch (error) {
      finish(error instanceof DOMException && error.name === "NotAllowedError" ? denied : unavailable);
      abort(recognition);
    }
  }

  if (compact || contact) return <div ref={owner} className={contact ? "contact-dictation" : "composer-mic"}>
    <button type="button" className={contact ? "vn-support-tool" : "composer-pill"}
      aria-label={label} aria-pressed={listening} aria-describedby={id} onClick={listening ? stop : start}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-3 0h6"/></svg>
      {!notice && <span className={contact ? "vn-support-tool-tip" : "studio-dictation-tip"} aria-hidden="true">{label}</span>}
    </button>
    <span id={id} className="sr-only">{privacy}</span>
    <span className={notice ? "studio-dictation-notice" : "sr-only"} role="status">
      {notice || (listening ? listeningLabel : "")}
    </span>
  </div>;

  return <div ref={owner}>
    <small>{privacy}</small>
    <div>{listening ? <>
      <button type="button" onClick={stop}>{label}</button>
      <button type="button" onClick={cancel}>{en ? "Cancel" : "Avbryt"}</button>
    </> : <button type="button" onClick={start}>{label}</button>}</div>
    <span role="status">{listening ? listeningLabel : notice}</span>
  </div>;
}
