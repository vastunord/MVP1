"use client";
import { useEffect, useRef, useState } from "react";

type Recognition = {
  lang: string; start(): void; stop(): void; abort(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
};
type SpeechBrowser = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
export function StudioDictation({ en, append }: { en:boolean; append:(text:string)=>void }) {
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
  return <div>
    <small>{en ? "Your browser may send speech to its dictation service." : "Nettleseren kan sende tale til dikteringstjenesten sin."}</small>
    <div>{listening ? <>
      <button onClick={() => active.current?.stop()}>{en ? "Stop dictation" : "Stopp diktering"}</button>
      <button onClick={() => { const r=active.current; active.current=null; r?.abort(); setListening(false); }}>{en ? "Cancel" : "Avbryt"}</button>
    </> : <button onClick={start}>{en ? "Dictate" : "Dikter"}</button>}</div>
    <span role="status">{listening ? (en ? "Listening…" : "Lytter …") : notice}</span>
  </div>;
}
