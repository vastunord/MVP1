"use client";
import { useEffect, useId, useRef, useState } from "react";

type Recognition = {
  lang: string; start(): void; stop(): void; abort(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
};
type SpeechBrowser = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
export function StudioDictation({ en, append, compact = false }: { en:boolean; append:(text:string)=>void; compact?:boolean }) {
  const id = useId();
  const active = useRef<Recognition | null>(null);
  const [listening,setListening] = useState(false);
  const [notice,setNotice] = useState("");
  useEffect(() => () => {
    const recognition = active.current;
    active.current = null;
    recognition?.abort();
  }, []);
  function start() {
    const browser = window as SpeechBrowser;
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Engine) {
      setNotice(en ? "Type your instructions or use keyboard dictation." : "Skriv instruksjonen eller bruk tastaturets diktering.");
      return;
    }
    const recognition = new Engine();
    active.current = recognition;
    recognition.lang = en ? "en" : "nb-NO";
    let transcript = "";
    recognition.onresult = event => { transcript = Array.from(event.results, result => result[0].transcript).join(" "); };
    recognition.onerror = () => {
      if (active.current !== recognition) return;
      active.current = null;
      setListening(false);
      setNotice(en ? "Dictation stopped. You can keep typing." : "Dikteringen stoppet. Du kan fortsette å skrive.");
    };
    recognition.onend = () => {
      if (active.current !== recognition) return;
      active.current = null;
      setListening(false);
      if (transcript.trim()) append(transcript.trim());
    };
    try { recognition.start(); setListening(true); setNotice(""); }
    catch { recognition.onerror(); }
  }
  if (compact) {
    const label=listening ? (en?"Stop dictation":"Stopp diktering") : (en?"Use microphone":"Bruk mikrofon");
    return <div className="composer-mic">
      <button type="button" className="composer-pill" aria-label={label} aria-pressed={listening} aria-describedby={id}
        title={label} onClick={()=>listening ? active.current?.stop() : start()}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-3 0h6"/></svg>
      </button>
      <span id={id} className={notice ? "composer-mic-notice" : "sr-only"} role="status">
        {notice || (listening ? (en?"Listening…":"Lytter …") : (en?"Your browser may send speech to its dictation service.":"Nettleseren kan sende tale til dikteringstjenesten."))}
      </span>
    </div>;
  }
  return <div>
    <small>{en ? "Your browser may send speech to its dictation service." : "Nettleseren kan sende tale til dikteringstjenesten sin."}</small>
    <div>{listening ? <>
      <button onClick={() => active.current?.stop()}>{en ? "Stop dictation" : "Stopp diktering"}</button>
      <button onClick={() => { const r=active.current; active.current=null; r?.abort(); setListening(false); }}>{en ? "Cancel" : "Avbryt"}</button>
    </> : <button onClick={start}>{en ? "Dictate" : "Dikter"}</button>}</div>
    <span role="status">{listening ? (en ? "Listening…" : "Lytter …") : notice}</span>
  </div>;
}
