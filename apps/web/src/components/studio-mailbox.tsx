"use client";
import { useEffect, useRef, useState } from "react";
import { StudioHumanCheck } from "./studio-human-check";
import type { FormEvent } from "react";
import Link from "next/link";
import { publicHref } from "@/lib/i18n";
import { remainingRendersLabel } from "@/lib/render-entitlement";

export function StudioMailbox({ en, sitekey, member, freeGuest = false, onVerified, onAddressVerified, verificationOnly = false, controlled = false }: {
  en: boolean; sitekey?: string; member?: boolean; freeGuest?:boolean; onVerified?:(value:boolean)=>void;
  onAddressVerified?:(email:string)=>void;verificationOnly?:boolean; controlled?:boolean;
}) {
  const compact = Boolean(onAddressVerified);
  const upgrade = useRef<HTMLDialogElement>(null);
  const editingAddress = useRef(false);
  const [step, setStep] = useState<"email" | "code" | "verified">("email");
  const [allowance,setAllowance] = useState<{remaining:number;held:number}|null>(null);
  const [email, setEmail] = useState("");
  const [binding,setBinding] = useState("");
  const [token,setToken] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (compact) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch("/api/studio/mailbox" + (freeGuest ? "?guest=1" : ""), {cache:"no-store", signal:controller.signal});
        if (!response.ok) return;
        const data = await response.json();
        if (data.status === "verified") {
          if (!editingAddress.current) setStep("verified");
          setAllowance(data.allowance);
          onVerified?.(!editingAddress.current);
        } else if (data.status === "paid") {
          setStep("verified");
          setAllowance(null);
        }
      } catch {}
    }
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("vn:render-allowance", refresh);
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 60_000);
    return () => {
      controller.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("vn:render-allowance", refresh);
      window.clearInterval(timer);
    };
  }, [compact,freeGuest,onVerified]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const send = step === "email";
      const action = send && !binding ? "challenge" : send ? "send" : "confirm";
      const response = await fetch("/api/studio/mailbox", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify(send ? {action, email, binding, token, locale:en ? "en" : "nb"} : {action:"confirm",code}),
      });
      if (action === "challenge" && response.ok) {
        const result = await response.json();
        setBinding(result.binding);
        return;
      }
      setBinding("");
      setToken("");
      if (response.ok) {
        setStep(send ? "code" : "verified");
        setCode("");
        if (!send) {
          editingAddress.current = false;
          onVerified?.(true);
          if (onAddressVerified) { onAddressVerified(email.trim().toLowerCase()); return; }
          const usage = await fetch("/api/studio/mailbox" + (freeGuest ? "?guest=1" : ""),{cache:"no-store"});
          if (usage.ok) setAllowance((await usage.json()).allowance ?? null);
        }
      } else if (response.status === 429) {
        setMessage(en ? "Please wait before requesting another code." : "Vent litt før du ber om en ny kode.");
      } else if (send && response.status===422) {
        setMessage(en ? "Use a permanent email address to render." : "Bruk en fast e-postadresse for å generere bilder.");
      } else if (!send && response.status === 400) {
        setMessage(en ? "Check the code or request a new one." : "Sjekk koden eller be om en ny.");
      } else if (controlled && action === "challenge" && response.status === 503) {
        setMessage(en ? "Rendering is in limited testing. Use your invited email address or try again later." : "Bildegenerering er under begrenset testing. Bruk den inviterte e-postadressen eller prøv igjen senere.");
      } else throw Error();
    } catch { setBinding(""); setToken(""); setMessage(en ? "Email verification is unavailable. Your draft is still here." : "E-postbekreftelse er utilgjengelig. Utkastet ditt er bevart."); }
    finally { setBusy(false); }
  }
  return <>
  {!member && sitekey && <form className={compact ? "studio-mailbox studio-mailbox-inline" : "studio-mailbox"} onSubmit={submit}>
    {step === "verified" ? compact ? null : <p role="status">{en ? "Email verified for this browser." : "E-posten er bekreftet for denne nettleseren."}</p> :
      <>
        {!compact && <p>{en ? "Your email is used for private gallery delivery, recovery and your render allowance." :
          "E-posten din brukes til levering og gjenoppretting av privat galleri og til genereringskvoten din."}</p>}
        {step === "email" ? <label><span className={compact?"sr-only":undefined}>{en ? "Email address" : "E-postadresse"}</span><input type="email" placeholder={compact?(en?"Email address":"E-postadresse"):undefined} autoComplete="email" required maxLength={254} value={email} onChange={e => {setEmail(e.target.value); setBinding(""); setToken("");}} disabled={busy}/></label> :
          <label><span className={compact?"sr-only":undefined}>{en ? "Eight-digit email code" : "Åttesifret e-postkode"}</span><input type="text" placeholder={compact?(en?"Email code":"E-postkode"):undefined} inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{8}" maxLength={8} value={code} onChange={e => setCode(e.target.value)}/></label>}
        {binding && <StudioHumanCheck binding={binding} sitekey={sitekey} en={en} onToken={setToken}/>}
        {binding && !token && <button type="button" onClick={() => {setBinding(""); setToken("");}}>{en ? "Restart verification" : "Start bekreftelsen på nytt"}</button>}
        <button title={compact ? (step==="code" ? verificationOnly ? (en?"Verify and restore the draft":"Bekreft og hent utkastet")
          : (en?"Verify the code and start your render":"Bekreft koden og start genereringen") : (en?"Verify your email address":"Bekreft e-postadressen")) : undefined} disabled={busy || Boolean(binding && !token)}>{compact ? (en?"Verify":"Bekreft") : step === "email" && !binding ? (en ? "Continue to verification" : "Fortsett til bekreftelse") : step === "email" ? (en ? "Send code" : "Send kode") : (en ? "Verify code" : "Bekreft kode")}</button>
      </>}
    {!compact && step !== "email" && <button type="button" disabled={busy} onClick={() => { editingAddress.current = true; onVerified?.(false); setStep("email"); setCode(""); setMessage(""); }}>{en ? "Use another email or request a new code" : "Bruk en annen e-post eller be om ny kode"}</button>}
    {message && <p role="alert">{message}</p>}
    {compact && step==="code" && message && <button type="button" onClick={()=>{
      setStep("email");setCode("");setMessage("");
    }}>{en?"Request a new code":"Be om en ny kode"}</button>}
  </form>}
  {step === "verified" && allowance && <div className="studio-allowance">
    <p role="status">{remainingRendersLabel(allowance.remaining, en)}</p>
    {!freeGuest && allowance.remaining === 0 && <>
      <button type="button" onClick={() => upgrade.current?.showModal()}>{en ? "Upgrade options" : "Oppgraderingsalternativer"}</button>
      <dialog ref={upgrade} className="studio-upgrade" aria-labelledby="studio-upgrade-title">
        <h2 id="studio-upgrade-title">{en ? "Free render limit reached" : "Grensen for gratis generering er nådd"}</h2>
        <p>{en ? "Contact us for help with additional renders." : "Kontakt oss for hjelp med flere genereringer."}</p>
        <Link href={publicHref("/contact", en ? "en" : "nb-NO")}>{en ? "Contact VastuNord" : "Kontakt VastuNord"}</Link>
        <form method="dialog"><button>{en ? "Close" : "Lukk"}</button></form>
      </dialog>
    </>}
  </div>}
  </>;
}
