"use client";
import { useEffect, useState } from "react";
import { StudioHumanCheck } from "./studio-human-check";
import type { FormEvent } from "react";

export function StudioMailbox({ en, sitekey }: { en: boolean; sitekey:string }) {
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
    fetch("/api/studio/mailbox", {cache:"no-store", signal:controller.signal})
      .then(async response => { if (response.ok) { const data = await response.json(); if (data.status === "verified") {setStep("verified"); setAllowance(data.allowance);} } })
      .catch(() => {});
    return () => controller.abort();
  }, []);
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
          const usage = await fetch("/api/studio/mailbox",{cache:"no-store"});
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
  return <form className="studio-mailbox" onSubmit={submit}>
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
    {step !== "email" && <button type="button" disabled={busy} onClick={() => { setStep("email"); setCode(""); setMessage(""); }}>{en ? "Use another email or request a new code" : "Bruk en annen e-post eller be om ny kode"}</button>}
    {step === "verified" && allowance && <p>{en ? `Today's allowance: ${allowance.remaining} available, ${allowance.held} reserved (Oslo time).` :
      `Dagens kvote: ${allowance.remaining} tilgjengelige, ${allowance.held} reserverte (Oslo-tid).`}</p>}
    {message && <p role="alert">{message}</p>}
  </form>;
}
