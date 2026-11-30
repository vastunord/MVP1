"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { publicHref, type Locale } from "@/lib/i18n";
import { contactPolicy, type SupportTopic } from "@/lib/support";
import "./support-form.css";

type Dictation = {
  lang: string; start(): void; abort(): void;
  onresult: ((event: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null;
};
type VoiceWindow = Window & { SpeechRecognition?: new() => Dictation; webkitSpeechRecognition?: new() => Dictation };
const noChange = () => () => {};
const voiceSupported = () => Boolean((window as VoiceWindow).SpeechRecognition || (window as VoiceWindow).webkitSpeechRecognition);

export function SupportForm({ locale, topic, newsletter }: { locale: Locale; topic: SupportTopic; newsletter: boolean }) {
  const en = locale === "en";
  const t = (nb: string, english: string) => en ? english : nb;
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"ready" | "saving" | "saved" | "error" | "limited">("ready");
  const [note, setNote] = useState("");
  const [improving, setImproving] = useState(false);
  const hasVoice = useSyncExternalStore(noChange, voiceSupported, () => false);
  const [listening, setListening] = useState(false);
  const voice = useRef<Dictation | null>(null);
  const submission = useRef<{ value: string; id: string } | null>(null);
  const submitted = useRef(false);
  useEffect(() => () => voice.current?.abort(), []);
  function dictate() {
    if (voice.current) { voice.current.abort(); return; }
    const browser = window as VoiceWindow, Recognizer = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Recognizer) return;
    const instance = new Recognizer();
    voice.current = instance;
    instance.lang = locale;
    instance.onresult = event => setMessage(old => [old, event.results[0]?.[0]?.transcript].filter(Boolean).join(" ").slice(0, 4000));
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
        body: JSON.stringify({ question: original, language: locale }) });
      const data = await result.json();
      if (result.ok && data.kind === "home" && typeof data.answer === "string") {
        setMessage(current => current === original ? data.answer.slice(0,4000) : current);
      } else setNote(result.status === 401 ? t("Logg inn for å bruke Prana, eller send teksten slik den er.", "Sign in to use Prana, or send your own wording.") :
        t("Prana kunne ikke forbedre teksten. Du kan redigere og sende den selv.", "Prana could not improve this message. You can edit and send your own wording."));
    } catch { setNote(t("Prana er utilgjengelig. Teksten din er beholdt.", "Prana is unavailable. Your wording is preserved.")); }
    finally { setImproving(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted.current) return;
    const form = new FormData(event.currentTarget);
    const data = { name: form.get("name"), email: form.get("email"), phone: form.get("phone"), website: form.get("website"),
      message, topic, locale, policy: contactPolicy, permission: form.has("permission") };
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
    {note && <p>{note}</p>}<Link href="/app/">{t("Åpne Studio", "Open Studio")}</Link>
  </div>;
  return <form className="vn-support-form" onSubmit={submit}>
    <fieldset disabled={state === "saving"}><legend>{t("Dine kontaktopplysninger", "Your contact details")}</legend>
      <label>{t("Navn", "Name")}<input required name="name" autoComplete="name" maxLength={100}/></label>
      <label>{t("E-post", "Email")}<input required type="email" name="email" autoComplete="email" maxLength={254}/></label>
      <label>{t("Telefon (valgfritt)", "Phone (optional)")}<input type="tel" name="phone" autoComplete="tel" maxLength={32} pattern={String.raw`[+0-9\(\). \-]{5,32}`}/></label>
      <label className="vn-intake-trap" aria-hidden="true">Website<input name="website" autoComplete="off" tabIndex={-1}/></label>
      <label>{t("Melding", "Message")}<textarea name="message" value={message} onChange={e => setMessage(e.target.value)} required minLength={10} maxLength={4000} rows={5}/></label>
      <small>{t("Velger du «Forbedre med Prana», sendes bare meldingsteksten til Azure OpenAI. Fjern adresser og private opplysninger først. Diktering kan bruke nettleserens taletjeneste.", "Choosing “Improve with Prana” sends only the message text to Azure OpenAI. Remove addresses and personal details first. Dictation may use your browser’s speech service.")}</small>
      <div className="vn-support-tools"><button type="button" disabled={improving || message.trim().length < 3} onClick={improve}>
        {improving ? t("Forbedrer …", "Improving …") : t("Forbedre med Prana", "Improve with Prana")}</button>
        {hasVoice && <button type="button" onClick={dictate} aria-pressed={listening}>{listening ? t("Stopp diktering", "Stop dictation") : t("Dikter melding", "Dictate message")}</button>}</div>
      <label className="vn-support-check"><input required type="checkbox" name="permission"/>{t("Vastu Nord kan lagre meldingen og kontakte meg om denne henvendelsen.", "Vastu Nord may save this enquiry and contact me about it.")}</label>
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
