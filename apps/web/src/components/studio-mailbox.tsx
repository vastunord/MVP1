"use client";
import { useEffect, useRef, useState } from "react";
import { StudioHumanCheck } from "./studio-human-check";
import type { FormEvent } from "react";
import Link from "next/link";
import { publicHref } from "@/lib/i18n";
import { dailyFreeRenderLimit, remainingRendersLabel } from "@/lib/render-entitlement";

export function StudioMailbox({ en, sitekey, member, freeGuest = false, onVerified }: { en: boolean; sitekey?: string; member?: boolean; freeGuest?:boolean; onVerified?:(value:boolean)=>void }) {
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
  }, [freeGuest,onVerified]);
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
          const usage = await fetch("/api/studio/mailbox" + (freeGuest ? "?guest=1" : ""),{cache:"no-store"});
          if (usage.ok) setAllowance((await usage.json()).allowance ?? null);
        }
      } else if (response.status === 429) {
        setMessage(en ? "Please wait before requesting another code." : "Vent litt før du ber om en ny kode.");
      } else if (!send && response.status === 400) {
        setMessage(en ? "Check the code or request a new one." : "Sjekk koden eller be om en ny.");
      } else throw Error();
    } catch { setBinding(""); setToken(""); setMessage(en ? "Email verification is unavailable. Your draft is still here." : "E-postbekreftelse er utilgjengelig. Utkastet ditt er bevart."); }
    finally { setBusy(false); }
  }
  return <>
  {!member && sitekey && <form className="studio-mailbox" onSubmit={submit}>
    {step === "verified" ? <p role="status">{en ? "Email verified for this browser." : "E-posten er bekreftet for denne nettleseren."}</p> :
      <>
        <p>{en ? "Your email is used for private gallery delivery, recovery and your daily allowance." :
          "E-posten din brukes til levering og gjenoppretting av privat galleri og til dagskvoten din."}</p>
        {step === "email" ? <label>{en ? "Email address" : "E-postadresse"}<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => {setEmail(e.target.value); setBinding(""); setToken("");}} disabled={busy}/></label> :
          <label>{en ? "Enter the eight-digit code from your email" : "Skriv den åttesifrede koden fra e-posten"}<input type="text" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{8}" maxLength={8} value={code} onChange={e => setCode(e.target.value)}/></label>}
        {binding && <StudioHumanCheck binding={binding} sitekey={sitekey} en={en} onToken={setToken}/>}
        {binding && !token && <button type="button" onClick={() => {setBinding(""); setToken("");}}>{en ? "Restart verification" : "Start bekreftelsen på nytt"}</button>}
        <button disabled={busy || Boolean(binding && !token)}>{step === "email" && !binding ? (en ? "Continue to verification" : "Fortsett til bekreftelse") : step === "email" ? (en ? "Send code" : "Send kode") : (en ? "Verify code" : "Bekreft kode")}</button>
      </>}
    {step !== "email" && <button type="button" disabled={busy} onClick={() => { editingAddress.current = true; onVerified?.(false); setStep("email"); setCode(""); setMessage(""); }}>{en ? "Use another email or request a new code" : "Bruk en annen e-post eller be om ny kode"}</button>}
    {message && <p role="alert">{message}</p>}
  </form>}
  {step === "verified" && allowance && <div className="studio-allowance">
    <p role="status">{remainingRendersLabel(allowance.remaining, en)}</p>
    {!freeGuest && allowance.remaining === 0 && <>
      <button type="button" onClick={() => upgrade.current?.showModal()}>{en ? "Upgrade options" : "Oppgraderingsalternativer"}</button>
      <dialog ref={upgrade} className="studio-upgrade" aria-labelledby="studio-upgrade-title">
        <h2 id="studio-upgrade-title">{en ? "Daily render limit reached" : "Dagens genereringsgrense er nådd"}</h2>
        <p>{en ? `Your ${dailyFreeRenderLimit} free renders renew at midnight in Oslo. Contact us to ask about paid access.` : `Dine ${dailyFreeRenderLimit} gratis genereringer fornyes ved midnatt i Oslo. Kontakt oss om betalt tilgang.`}</p>
        <Link href={publicHref("/pricing", en ? "en" : "nb-NO")}>{en ? "Ask about paid access" : "Spør om betalt tilgang"}</Link>
        <form method="dialog"><button>{en ? "Close" : "Lukk"}</button></form>
      </dialog>
    </>}
  </div>}
  </>;
}
