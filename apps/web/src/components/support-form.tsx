"use client";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/min";
import { publicHref, type Locale } from "@/lib/i18n";
import { enquiryImproveVersion } from "@/lib/render-processing-consent";
import { contactPolicy, pranaSupportDraftKey, readSharedPranaDraft, supportBrowserFamily, type SupportTopic } from "@/lib/support";
import { PranaMark } from "./prana-mark";
import { StudioDictation } from "./studio-dictation";
import "./support-form.css";

const noChange = () => () => {};
const emailDomains = ["gmail.com","outlook.com","hotmail.com","icloud.com","yahoo.com","proton.me","live.com","online.no"];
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
  const [emailName,setEmailName] = useState("");
  const [domain,setDomain] = useState("");
  const [customDomain,setCustomDomain] = useState("");
  const contactId=useId();
  const phoneInput=useRef<HTMLInputElement>(null);
  const emailInput=useRef<HTMLInputElement>(null);
  const domainInput=useRef<HTMLInputElement>(null);
  const domainSelect=useRef<HTMLSelectElement>(null);
  const countries=useMemo(()=>{
    const regions=new Intl.DisplayNames([locale],{type:"region"});
    return getCountries().map(code=>({code,name:regions.of(code) ?? code,dial:getCountryCallingCode(code)}))
      .sort((left,right)=>left.name.localeCompare(right.name,locale));
  },[locale]);
  const messageId = useId();
  const writingHelpId = useId();
  const submission = useRef<{ value: string; id: string } | null>(null);
  const submitted = useRef(false);
  const improveLabel = improving ? t("Forbedrer …", "Improving …") : t("Forbedre med Prāṇa", "Improve with Prāṇa");
  const undoLabel = t("Angre forbedring", "Undo improvement");
  async function improve() {
    const original = message;
    setImproving(true); setNote("");
    try {
      const result = await fetch("/api/studio/improve", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: original, language: locale, purpose: "enquiry", permission: enquiryImproveVersion }) });
      const data = await result.json();
      if (result.ok && data.kind === "home" && typeof data.answer === "string" && data.answer.trim() && data.answer.length <= 4000) {
        setDraft(current => (current.value ?? message) === original ? {value:data.answer,original} : current);
      } else setNote(result.status === 401 ? t("Økten kunne ikke bekreftes. Teksten er beholdt, og du kan sende den slik den er.", "Your session could not be verified. Your wording is preserved and can still be sent.") :
        t("Prāṇa kunne ikke forbedre teksten. Du kan redigere og sende den selv.", "Prāṇa could not improve this message. You can edit and send your own wording."));
    } catch { setNote(t("Prāṇa er utilgjengelig. Teksten din er beholdt.", "Prāṇa is unavailable. Your wording is preserved.")); }
    finally { setImproving(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted.current) return;
    const form = new FormData(event.currentTarget);
    const name=[form.get("givenName"),form.get("familyName")].map(part=>String(part ?? "").trim()).join(" ");
    const phoneText=String(form.get("phone") ?? "").trim();
    const phone=phoneText ? parsePhoneNumberFromString(phoneText,{defaultCountry:form.get("country") as CountryCode,extract:false}) : undefined;
    if (phoneText && !phone?.isPossible()) {
      phoneInput.current?.setCustomValidity(t("Skriv inn et telefonnummer som passer valgt land.","Enter a contact number for the selected country."));
      phoneInput.current?.reportValidity();
      return;
    }
    const directEmail=emailName.includes("@");
    const host=(directEmail ? emailName.split("@")[1] : domain==="custom" ? customDomain : domain).trim();
    const email=directEmail ? emailName.trim() : emailName.trim()+"@"+host;
    const emailCheck=document.createElement("input");
    emailCheck.type="email";
    emailCheck.value=email;
    if (!emailCheck.validity.valid || !host.includes(".") || email.length>254) {
      const field=domainInput.current ?? emailInput.current;
      field?.setCustomValidity(t("Skriv inn en gyldig e-postadresse.","Enter a valid email address."));
      field?.reportValidity();
      return;
    }
    const data = {name,email,phone:phone?.number ?? "",website:form.get("website"),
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
      <div className="vn-support-names">
        <label>{t("Fornavn","First Name")}<input required name="givenName" autoComplete="given-name" maxLength={49}/></label>
        <label>{t("Etternavn","Last Name")}<input required name="familyName" autoComplete="family-name" maxLength={50}/></label>
      </div>
      <div className="vn-support-contact-row">
        <div className="vn-support-field">
          <label htmlFor={contactId+"-phone"}>{t("Telefonnummer","Contact No.")} <span className="vn-contact-optional">{t("(valgfritt)","(optional)")}</span></label>
          <div className="vn-support-phone">
            <select name="country" defaultValue="NO" aria-label={t("Land eller region","Country or region")}
              onChange={()=>phoneInput.current?.setCustomValidity("")}>
              {countries.map(({code,name,dial})=><option key={code} value={code}>+{dial} {name}</option>)}
            </select>
            <input id={contactId+"-phone"} name="phone" ref={phoneInput} type="tel" autoComplete="tel-national" maxLength={32}
              onChange={event=>event.currentTarget.setCustomValidity("")}/>
          </div>
        </div>
        <div className="vn-support-field">
          <label htmlFor={contactId+"-email"}>{t("E-postadresse","Email address")}</label>
          <div className="vn-support-email">
            <input id={contactId+"-email"} required type="text" inputMode="email" autoComplete="email" ref={emailInput}
              spellCheck={false} autoCapitalize="none" maxLength={254} value={emailName}
              onChange={event=>{
                event.currentTarget.setCustomValidity("");
                domainInput.current?.setCustomValidity("");
                setEmailName(event.currentTarget.value);
              }}
              onBlur={event=>{
                const [local,host,...extra]=event.currentTarget.value.split("@");
                if (local && host && !extra.length) {
                  const normalized=host.trim().toLowerCase();
                  setEmailName(local);
                  setDomain(emailDomains.includes(normalized) ? normalized : "custom");
                  setCustomDomain(normalized);
                }
              }}/>
            <span aria-hidden="true">@</span>
            {domain==="custom" ? <div className="vn-support-custom-domain">
              <input required type="text" inputMode="email" ref={domainInput} spellCheck={false} autoCapitalize="none"
                aria-label={t("Eget e-postdomene","Custom email domain")} maxLength={253} value={customDomain}
                placeholder={t("domene.no","domain.com")}
                onChange={event=>{event.currentTarget.setCustomValidity("");setCustomDomain(event.currentTarget.value);}}/>
              <button type="button" aria-label={t("Velg e-postdomene","Choose an email domain")} onClick={()=>{
                setDomain("");emailInput.current?.setCustomValidity("");requestAnimationFrame(()=>domainSelect.current?.focus());
              }}>
                <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m4 6 4 4 4-4"/></svg>
              </button>
            </div> : <select required={!emailName.includes("@")} ref={domainSelect} aria-label={t("E-postdomene","Email domain")} value={domain}
              onChange={event=>{
                const selected=event.currentTarget.value;
                emailInput.current?.setCustomValidity("");
                setDomain(selected);
                if (selected === "custom") requestAnimationFrame(()=>domainInput.current?.focus());
              }}>
              <option value="" disabled>{t("Domene","Domain")}</option>
              {emailDomains.map(host=><option key={host} value={host}>{host}</option>)}
              <option value="custom">{t("Eget domene…","Custom domain…")}</option>
            </select>}
          </div>
        </div>
      </div>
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
            <button className="vn-support-tool" type="button" disabled={improving || message.trim().length < 3} onClick={improve} aria-label={improveLabel} aria-describedby={writingHelpId} aria-busy={improving} title={improveLabel}>
              <PranaMark size={28}/>
              <span className="vn-support-tool-tip" aria-hidden="true">{improveLabel}</span>
            </button>
            <StudioDictation contact en={en} append={(words) => setDraft(current => ({
              value: [current.value ?? message, words].filter(Boolean).join(" ").slice(0, 4000), original: null,
            }))}/>
          </div>
        </div>
        <small className="vn-support-writing-help" id={writingHelpId} title={t("Forbedre med Prāṇa sender bare meldingsutkastet til Groq for omskriving. Diktering bruker nettleserens taletjeneste.", "Improve with Prāṇa sends only your draft message to Groq to rewrite it. Dictation uses your browser’s speech service.")}>{t("Kun utkast til Groq · Diktering i nettleseren", "Draft only via Groq · Browser dictation")}</small>
      </div>
      {fromPrana && <small>{t("Du kan redigere utdraget. Det deles med support når du sender skjemaet.", "You can edit this excerpt. Support receives it when you submit the form.")}</small>}
      <label className="vn-support-check"><input required type="checkbox" name="permission"/>{t("VastuNord kan lagre meldingen og kontakte meg om denne henvendelsen.", "VastuNord may save this enquiry and contact me about it.")}</label>
      {construction && <label className="vn-support-check"><input type="checkbox" name="review"/>{t("Jeg gir autoriserte saksbehandlere hos VastuNord tilgang til en privat kopi uten vannmerke for vurdering av denne henvendelsen. Bruk samme e-postadresse som i Studio.","I authorize VastuNord staff to retrieve a private, unmarked copy for construction review of this enquiry. Use your Studio account email.")}</label>}
      {topic==="support" && <label hidden className="vn-support-check"><input type="checkbox" name="device"/>{t("Ta med nettleserens navn og hovedversjon for feilsøking (valgfritt).","Include browser name and major version for troubleshooting (optional).")}</label>}
      {newsletter && <label className="vn-support-check"><input type="checkbox" name="newsletter"/>{t("Send meg en egen e-post for å bekrefte påmelding til nyhetsbrevet.", "Send me a separate email to confirm newsletter signup.")}</label>}
      <div className="vn-support-send">
        <Link href={publicHref("/privacy", locale)}>{t("Personvern", "Privacy")}</Link>
        <button className="mk-action" type="submit">{state === "saving" ? t("Sender …", "Sending …") : t("Send melding", "Send message")}</button>
      </div>
    </fieldset>
    {(state === "error" || state === "limited") && <p role="alert">{state === "limited" ?
      t("For mange forespørsler. Prøv igjen senere.", "Too many requests. Please try again later.") :
      t("Vi kunne ikke bekrefte mottak. Behold teksten og prøv igjen.", "We could not confirm receipt. Your text is preserved for retry.")}</p>}
    {note && <p role="status">{note}</p>}
  </form>;
}
