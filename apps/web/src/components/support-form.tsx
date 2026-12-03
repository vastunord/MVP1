"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { publicHref, type Locale } from "@/lib/i18n";
import { contactPolicy, pranaSupportDraftKey, readSharedPranaDraft, supportBrowserFamily, type SupportTopic } from "@/lib/support";
import { PranaMark } from "./prana-mark";
import "./support-form.css";

type Dictation = {
  lang: string; start(): void; abort(): void;
  onresult: ((event: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null;
};
type VoiceWindow = Window & { SpeechRecognition?: new() => Dictation; webkitSpeechRecognition?: new() => Dictation };
const noChange = () => () => {};
const voiceSupported = () => Boolean((window as VoiceWindow).SpeechRecognition || (window as VoiceWindow).webkitSpeechRecognition);
function constructionJob() {
  const id = new URLSearchParams(window.location.search).get("render");
  return id && /^[A-Za-z0-9_-]{1,120}$/.test(id) ? id : "";
}

export function SupportForm({ locale, topic, newsletter }: { locale: Locale; topic: SupportTopic; newsletter: boolean }) {
  const en = locale === "en";
  const t = (nb: string, english: string) => en ? english : nb;
  const starters: Record<SupportTopic,string> = {
    support:t("Jeg trenger hjelp med ", "I need help with "),
    sales:t("Jeg ønsker å visualisere ", "I would like to visualize "),
    partnership:t("Jeg ønsker å samarbeide om ", "I would like to partner on "),
    feedback:t("Min tilbakemelding gjelder ", "My feedback is about "),
    watermark:t("Jeg ønsker en vurdering av vannmerket på ", "I would like a watermark review for "),
  };
  const [draft, setDraft] = useState<{value: string | null; original: string | null}>({value:null, original:null});
  const message = draft.value ?? starters[topic];
  const [fromPrana, setFromPrana] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("source") !== "prana") return;
    const restore=requestAnimationFrame(()=>{
      try {
        const text = readSharedPranaDraft(sessionStorage.getItem(pranaSupportDraftKey));
        sessionStorage.removeItem(pranaSupportDraftKey);
        if (text) { setDraft(current=>current.value === null ? {value:text,original:null} : current); setFromPrana(true); }
      } catch { /* Browser storage is optional. The contact form still works. */ }
    });
    return ()=>cancelAnimationFrame(restore);
  }, []);
  const [state, setState] = useState<"ready" | "saving" | "saved" | "error" | "limited">("ready");
  const [note, setNote] = useState("");
  const job = useSyncExternalStore(noChange, constructionJob, () => "");
  const construction = job && topic === "watermark";
  const [review,setReview]=useState<"idle"|"saving"|"allowed"|"failed">("idle");
  const reviewing=useRef(false);
  async function authorizeReview(contactId:string) {
    if(!construction || reviewing.current)return;
    reviewing.current=true;setReview("saving");
    try {
      const result=await fetch("/api/studio/construction-review",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"authorize",jobId:job,contactId,consent:true})});
      setReview(result.ok?"allowed":"failed");
    } catch {setReview("failed");} finally {reviewing.current=false;}
  }
  const [improving, setImproving] = useState(false);
  const messageId = useId();
  const writingHelpId = useId();
  const hasVoice = useSyncExternalStore(noChange, voiceSupported, () => false);
  const [listening, setListening] = useState(false);
  const voice = useRef<Dictation | null>(null);
  const submission = useRef<{ value: string; id: string } | null>(null);
  const submitted = useRef(false);
  const improveLabel = improving ? t("Forbedrer …", "Improving …") : t("Forbedre med Prana", "Improve with Prana");
  const undoLabel = t("Angre forbedring", "Undo improvement");
  const dictateLabel = listening ? t("Stopp diktering", "Stop dictation") : hasVoice
    ? t("Dikter melding", "Dictate message")
    : t("Diktering støttes ikke i denne nettleseren", "Dictation unavailable in this browser");
  useEffect(() => () => voice.current?.abort(), []);
  function dictate() {
    if (voice.current) { voice.current.abort(); return; }
    const browser = window as VoiceWindow, Recognizer = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Recognizer) {
      setNote(t("Diktering støttes ikke i denne nettleseren. Du kan skrive i meldingsfeltet.", "Dictation is unavailable in this browser. You can type in the message field."));
      return;
    }
    const instance = new Recognizer();
    voice.current = instance;
    instance.lang = locale;
    instance.onresult = event => setDraft(old => ({value:[old.value ?? message, event.results[0]?.[0]?.transcript].filter(Boolean).join(" ").slice(0, 4000), original:null}));
    instance.onerror = () => setNote(t("Mikrofonen er utilgjengelig. Du kan skrive i feltet.", "Microphone unavailable. You can type in the message field."));
    instance.onend = () => { voice.current = null; setListening(false); };
    try { instance.start(); setListening(true); }
    catch { voice.current = null; instance.onerror(); }
  }
  async function improve() {
    const original = message;
    setImproving(true); setNote("");
    try {
      const result = await fetch("/api/studio/improve", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: original, language: locale, purpose: "enquiry" }) });
      const data = await result.json();
      if (result.ok && data.kind === "home" && typeof data.answer === "string" && data.answer.trim() && data.answer.length <= 4000) {
        setDraft(current => (current.value ?? message) === original ? {value:data.answer,original} : current);
      } else setNote(result.status === 401 ? t("Økten kunne ikke bekreftes. Teksten er beholdt, og du kan sende den slik den er.", "Your session could not be verified. Your wording is preserved and can still be sent.") :
        t("Prana kunne ikke forbedre teksten. Du kan redigere og sende den selv.", "Prana could not improve this message. You can edit and send your own wording."));
    } catch { setNote(t("Prana er utilgjengelig. Teksten din er beholdt.", "Prana is unavailable. Your wording is preserved.")); }
    finally { setImproving(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted.current) return;
    const form = new FormData(event.currentTarget);
    const data = { name: form.get("name"), email: form.get("email"), phone: form.get("phone"), website: form.get("website"),
      message, topic, locale, policy: contactPolicy, permission: form.has("permission"),
      ...(topic==="support" && form.has("device") ? {includeDevice:true,browser:supportBrowserFamily(navigator.userAgent)} : {}),
      ...(fromPrana && topic === "support" ? {source:"prana"} : {}) };
    const value = JSON.stringify(data);
    if (value !== submission.current?.value) submission.current = { value, id: crypto.randomUUID() };
    submitted.current = true; setState("saving"); setNote("");
    try {
      const result = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...data, id: submission.current.id }) });
      if (!(result.status === 201 && (await result.json()).status === "received")) {
        setState(result.status === 429 ? "limited" : "error"); return;
      }
      setState("saved");
      if(construction && form.has("review"))await authorizeReview(submission.current.id);
      if (newsletter && form.has("newsletter")) {
        try {
          const signup = await fetch("/api/newsletter", { method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ email: data.email, locale, consent: true }) });
          if (signup.status !== 202 || (await signup.json()).status !== "check-email") throw Error();
          setNote(t("Sjekk e-posten din for eventuell bekreftelse på nyhetsbrevet.", "Check your inbox for newsletter confirmation if eligible."));
        } catch { setNote(t("Påmeldingen til nyhetsbrevet kunne ikke bekreftes. Henvendelsen er lagret.", "Newsletter signup could not be confirmed. Your enquiry was saved.")); }
      }
    } catch { setState("error"); }
    finally { submitted.current = false; }
  }
  if (state === "saved") return <div className="vn-support-form" role="status">
    <h3>{t("Henvendelsen er mottatt", "Your enquiry is in our inbox")}</h3>
    <p>{t("Vi svarer på e-postadressen du oppga.", "We’ll reply to the email address you provided.")}</p>
    {review==="saving" && <p>{t("Lagrer tillatelsen …","Saving permission …")}</p>}
    {review==="allowed" && <p>{t("Du har gitt saksbehandleren tilgang til en kopi uten vannmerke for denne saken.","You authorized staff to access an unmarked copy for this enquiry.")}</p>}
    {review==="failed" && <><p>{t("Henvendelsen er mottatt, men tillatelsen kunne ikke bekreftes. Kontroller at du bruker kontoen og e-postadressen som tilhører bildet.","Your enquiry was received. Permission could not be confirmed. Check that your signed-in account owns the image and matches the enquiry email.")}</p>
      <button type="button" onClick={()=>{if(submission.current)void authorizeReview(submission.current.id);}}>{t("Prøv å lagre tillatelsen igjen","Retry image permission")}</button></>}
    {note && <p>{note}</p>}
  </div>;
  return <form className="vn-support-form" onSubmit={submit}>
    <fieldset disabled={state === "saving"}><legend>{t("Dine kontaktopplysninger", "Your contact details")}</legend>
      <label>{t("Fullt navn", "Full Name")}<input required name="name" autoComplete="name" maxLength={100}/></label>
      <label>{t("E-post", "Email")}<input required type="email" name="email" autoComplete="email" maxLength={254}/></label>
      <label className="support-phone">{t("Telefon (valgfritt)", "Phone (optional)")}<input type="tel" name="phone" autoComplete="tel" maxLength={32} pattern={String.raw`[+0-9\(\). \-]{5,32}`}/></label>
      <label className="vn-intake-trap" aria-hidden="true">Website<input name="website" autoComplete="off" tabIndex={-1}/></label>
      <div className="support-message">
        <label htmlFor={messageId}>{t("Melding", "Message")}</label>
        <div className="vn-support-message-editor">
          <textarea id={messageId} aria-describedby={writingHelpId} name="message" value={message} onChange={e => setDraft({value:e.target.value,original:null})} required minLength={10} maxLength={4000} rows={2}/>
          <div className="vn-support-message-tools">
            {draft.original !== null && <button className="vn-support-tool" type="button" aria-label={undoLabel} title={undoLabel} disabled={improving} onClick={()=>setDraft(current=>current.original === null ? current : {value:current.original,original:null})}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5-5 5 5 5M4 10h10a6 6 0 0 1 0 12" transform="translate(0 -2)"/></svg>
              <span className="vn-support-tool-tip" aria-hidden="true">{undoLabel}</span>
            </button>}
            <button className="vn-support-tool" type="button" disabled={improving || message.trim().length < 3} onClick={improve} aria-label={improveLabel} aria-busy={improving} title={improveLabel}>
              <PranaMark size={28}/>
              <span className="vn-support-tool-tip" aria-hidden="true">{improveLabel}</span>
            </button>
            <button className="vn-support-tool" type="button" aria-disabled={!hasVoice} onClick={dictate} aria-pressed={listening} aria-label={dictateLabel} title={dictateLabel}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/></svg>
              <span className="vn-support-tool-tip" aria-hidden="true">{dictateLabel}</span>
            </button>
          </div>
        </div>
        <small className="vn-support-writing-help" id={writingHelpId} title={t("Prana sender bare meldingsteksten til Groq. Diktering bruker nettleserens taletjeneste.", "Prana sends only this message to Groq. Dictation uses your browser’s speech service.")}>{t("Prana: Groq · Tale: nettleserens taletjeneste", "Prana: Groq · Voice: browser speech service")}</small>
      </div>
      {fromPrana && <small>{t("Du kan redigere utdraget. Det deles med support når du sender skjemaet.", "You can edit this excerpt. Support receives it when you submit the form.")}</small>}
      <label className="vn-support-check"><input required type="checkbox" name="permission"/>{t("VastuNord kan lagre meldingen og kontakte meg om denne henvendelsen.", "VastuNord may save this enquiry and contact me about it.")}</label>
      {construction && <label className="vn-support-check"><input type="checkbox" name="review"/>{t("Jeg gir autoriserte saksbehandlere hos VastuNord tilgang til en privat kopi uten vannmerke for vurdering av denne henvendelsen. Bruk samme e-postadresse som i Studio.","I authorize VastuNord staff to retrieve a private, unmarked copy for construction review of this enquiry. Use your Studio account email.")}</label>}
      {topic==="support" && <label hidden className="vn-support-check"><input type="checkbox" name="device"/>{t("Ta med nettleserens navn og hovedversjon for feilsøking (valgfritt).","Include browser name and major version for troubleshooting (optional).")}</label>}
      <Link href={publicHref("/privacy", locale)}>{t("Personvern", "Privacy and cookies")}</Link>
      {newsletter && <label className="vn-support-check"><input type="checkbox" name="newsletter"/>{t("Send meg en egen e-post for å bekrefte påmelding til nyhetsbrevet.", "Send me a separate email to confirm newsletter signup.")}</label>}
      <button className="mk-action" type="submit">{state === "saving" ? t("Sender …", "Sending …") : t("Send melding", "Send message")}</button>
    </fieldset>
    {(state === "error" || state === "limited") && <p role="alert">{state === "limited" ?
      t("For mange forespørsler. Prøv igjen senere.", "Too many requests. Please try again later.") :
      t("Vi kunne ikke bekrefte mottak. Behold teksten og prøv igjen.", "We could not confirm receipt. Your text is preserved for retry.")}</p>}
    {note && <p role="status">{note}</p>}
  </form>;
}
