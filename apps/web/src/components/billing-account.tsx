"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";

type Account = {
  providers: ("vipps" | "stripe")[];
  plan: null | {
    title: string;
    units: number;
    amount: number;
    terms: string;
    termsNb: string;
    termsEn: string;
    consentKey: string;
  };
  agreements: { provider: string; state: string; portal:boolean }[];
  usage: { source: string; completed: number; pending: number }[];
  charges: {
    amount: number;
    captured: number;
    refunded: number;
    state: string;
    start: string;
    end: string;
    units: number;
    used: number;
    held: number;
    current: boolean;
    receipt:string|null; reference:string|null;
  }[];
};
export function BillingAccount({
  locale,
  wallet,
}: {
  locale: Locale;
  wallet: boolean;
}) {
  const t = (nb: string, en: string) => (locale === "en" ? en : nb);
  const [account, setAccount] = useState<Account | null>(null);
  const [status, setStatus] = useState<
    "loading" | "ready" | "signin" | "error"
  >("loading");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/billing", { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) {
          setStatus(r.status === 401 ? "signin" : "error");
          return;
        }
        const data: Account = await r.json();
        if (!controller.signal.aborted) {
          setAccount(data);
          setStatus("ready");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, [revision]);
  async function action(input: Record<string, unknown>) {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (result.url) window.location.assign(result.url);
      else {
        setConfirmStop(false);
        setRevision((v) => v + 1);
      }
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  const format = (n: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "NOK",
    }).format(n / 100);
  const date = (d: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: "Europe/Oslo",
    }).format(new Date(d));
  const stateName = (s: string) =>
    ({
      ACTIVE: t("Aktiv", "Active"),
      PAID: t("Betalt", "Paid"),
      FAILED: t("Avvist", "Failed"),
      REFUNDED: t("Refundert", "Refunded"),
      PARTIAL_REFUND: t("Delvis refundert", "Partially refunded"),
      PENDING: t("Venter på bekreftelse", "Awaiting confirmation"),
      EXPIRED: t("Utløpt", "Expired"),
      STOPPED: t("Avsluttet", "Stopped"),
      PAST_DUE: t("Forfalt", "Past due"),
    })[s] || s;
  const latest = account?.agreements[0],
    plan = account?.plan;
  const current = account?.charges.find((c) => c.current);
  const rows =
    account?.charges.filter(
      (c) =>
        !wallet ||
        filter === 0 ||
        (filter === 1 ? c.state === "PAID" : c.used > 0 || c.held > 0),
    ) || [];
  return (
    <section className="xp-panel">
      <h1>
        {wallet ? t("Bruksoversikt", "Usage") : t("Fakturering", "Billing")}
      </h1>
      <Link href={wallet ? "/app/billing" : "/app/credits"}>
        {wallet
          ? t("Se fakturering", "Billing overview")
          : t("Se kredittoversikt", "View allowance")}
      </Link>
      <div role="status">
        {status === "loading" &&
          t("Henter kontoopplysninger …", "Loading account details …")}
        {status === "signin" && (
          <Link href={locale === "en" ? "/en/login" : "/login"}>
            {t(
              "Logg inn for å se opplysningene dine",
              "Sign in to see your account details",
            )}
          </Link>
        )}
        {status === "error" &&
          t(
            "Kontoopplysninger er utilgjengelige.",
            "Account details are unavailable.",
          )}
        {error &&
          t(
            "Handlingen kunne ikke bekreftes. Kontroller status før du prøver igjen.",
            "The action could not be confirmed. Check the status before trying again.",
          )}
      </div>
      {status === "ready" && (
        <>
          <h2>
            {latest
              ? stateName(latest.state)
              : t("Ingen abonnement", "No subscription")}
          </h2>
          {current && (
            <p>
              {current.used} / {current.units}{" "}
              {t("bilder brukt", "images used")} · {current.held}{" "}
              {t("reservert", "reserved")} ·{" "}
              {Math.max(0, current.units - current.used - current.held)}{" "}
              {t("tilgjengelige til", "available until")} {date(current.end)}
            </p>
          )}
          {!wallet &&
            plan &&
            (!latest ||
              ["STOPPED", "EXPIRED", "PENDING"].includes(latest.state)) && (
              <div>
                <h3>{plan.title}</h3>
                <p>
                  {format(plan.amount)} /{" "}
                  {t("måned inkl. avgift", "month including tax")} ·{" "}
                  {plan.units} {t("bilder", "images")}
                </p>
                <p>{locale === "en" ? plan.termsEn : plan.termsNb}</p>
                <label>
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                  />{" "}
                  {t(
                    "Jeg godtar abonnementsvilkårene",
                    "I accept the subscription terms",
                  )}{" "}
                  ({plan.terms})
                </label>
                {account?.providers
                  .filter(
                    (p) => latest?.state !== "PENDING" || latest.provider === p,
                  )
                  .map((p) => (
                    <button
                      key={p}
                      type="button"
                      disabled={!accepted || busy}
                      onClick={() =>
                        void action({
                          action: "checkout",
                          provider: p,
                          consentKey: plan.consentKey,
                        })
                      }
                    >
                      {t("Fortsett til", "Continue to")}{" "}
                      {p === "vipps" ? "Vipps" : "Stripe"}
                    </button>
                  ))}
              </div>
            )}
          {!wallet && !plan && !latest && (
            <p>
              {t(
                "Ingen betalingsmåter er tilgjengelige.",
                "No payment methods are available.",
              )}
            </p>
          )}
          {!wallet &&
            latest &&
            ["ACTIVE", "PAST_DUE"].includes(latest.state) && (
              <div>
                {confirmStop ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void action({ action: "cancel" })}
                    >
                      {t("Bekreft avslutning", "Confirm cancellation")}
                    </button>{" "}
                    <button type="button" onClick={() => setConfirmStop(false)}>
                      {t("Behold abonnement", "Keep subscription")}
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmStop(true)}>
                    {t("Avslutt abonnement", "Cancel subscription")}
                  </button>
                )}
              </div>
            )}
          {!wallet && latest?.portal && <button type="button" disabled={busy} onClick={()=>void action({action:"portal"})}>{t("Administrer hos Stripe","Manage with Stripe")}</button>}
          {!wallet && <Link href={locale==="en"?"/en/contact":"/contact"}>{t("Kontakt oss om betaling","Contact billing support")}</Link>}
          <h2>
            {wallet
              ? t("Kredittaktivitet", "Allowance activity")
              : t("Betalingshistorikk", "Payment history")}
          </h2>
          {wallet && (
            <div className="xp-pills">
              {[
                t("Alle", "All"),
                t("Tildelt", "Granted"),
                t("Brukt", "Used"),
              ].map((s, i) => (
                <button
                  aria-pressed={i === filter}
                  key={s}
                  type="button"
                  onClick={() => setFilter(i)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {rows.length === 0 ? (
            <p>
              {t("Ingen transaksjoner å vise.", "No transactions to display.")}
            </p>
          ) : (
            <ul>
              {rows.map((c) => (
                <li key={c.start + ":" + c.end}>
                  {date(c.start)} – {date(c.end)} · {stateName(c.state)} ·{" "}
                  {format(c.captured - c.refunded)}
                  {!wallet && c.reference && <> · {c.reference}</>}
                  {!wallet && c.receipt && <a href={c.receipt} referrerPolicy="no-referrer"> {t("Kvittering","Receipt")}</a>}
                  {wallet && (
                    <>
                      {" "}
                      · {c.used} / {c.units}
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
          {wallet && Boolean(account?.usage.length) && (
            <section>
              <h3>{t("Bildejobber", "Render activity")}</h3>
              <ul>{account?.usage.map(u => <li key={u.source}>
                {u.source === "PAID" ? t("Abonnement", "Subscription") : u.source === "ACCEPTANCE" ? t("Testkjøring", "Test campaign") : t("Tidligere jobber", "Earlier jobs")}
                {" · "}{u.completed} {t("fullført", "completed")} · {u.pending} {t("venter", "pending")}
              </li>)}</ul>
            </section>
          )}
        </>
      )}
    </section>
  );
}
