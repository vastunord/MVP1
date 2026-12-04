"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import type { StripeTestPrice, StripeTestResult } from "@/server/stripe-test-checkout";
import { StripeTestRecoveryError, attachStripeTestSession, clearTerminalStripeTestAttempt, loadStripeTestAttempt, prepareStripeTestAttempt, recordStripeTestObservation, stripeTestTerminal, type StripeTestAttempt } from "@/lib/stripe-test-recovery";
import { ProviderDocumentLinks } from "./provider-billing-documents";

type Catalogue = { mode: "test"; scope: string; prices: StripeTestPrice[]; productionCredits: 0 };
const endpoint = "/api/billing/stripe-test";
const sessionPattern = /^cs_test_[a-zA-Z0-9]{1,150}$/;
function browserStorage() {
  try { return window.localStorage; } catch { throw new StripeTestRecoveryError("test_storage_unavailable"); }
}

export function StripeTestPanel({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [hidden, setHidden] = useState(true);
  const [failure, setFailure] = useState("");
  const [selected, setSelected] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const [attempt, setAttempt] = useState<StripeTestAttempt | null>(null);
  const [result, setResult] = useState<StripeTestResult | null>(null);
  const [revision, setRevision] = useState(0);
  const [cancelled, setCancelled] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
        if ([401, 404].includes(response.status)) { setHidden(true); return; }
        setHidden(false);
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "test_service_unavailable");
        const data = body as Catalogue;
        if (data.mode !== "test" || data.productionCredits !== 0 || !Array.isArray(data.prices)) throw new Error("test_service_unavailable");
        setCatalogue(data);
        setAccepted(false);
        const storage = browserStorage();
        let active = loadStripeTestAttempt(storage, data.scope);
        setAttempt(active);
        setSelected(value => active?.intent?.id || (data.prices.some(price => price.id === value) ? value : data.prices[0]?.id || ""));
        setFailure("");
        const query = new URLSearchParams(window.location.search);
        setCancelled(query.get("stripe_test_cancelled") === "1");
        const returned = query.get("stripe_test_session");
        if (returned && (!sessionPattern.test(returned) || (active?.sessionId && active.sessionId !== returned) || (active?.intent && !active.sessionId))) throw new Error("test_reconciliation_required");
        const session = active?.sessionId || returned;
        if (session) {
          const verified = await fetch(endpoint + "?session=" + encodeURIComponent(session), { cache: "no-store", signal: controller.signal });
          const outcome = await verified.json();
          if (!verified.ok) throw new Error(outcome.error || "test_service_unavailable");
          if (outcome.mode !== "test" || outcome.productionCredits !== 0 || outcome.sessionId !== session ||
              !["open", "pending", "expired", "confirmed", "refunded"].includes(outcome.state)) throw new Error("test_service_unavailable");
          active = recordStripeTestObservation(storage, data.scope, outcome);
          setAttempt(active);
          setResult(outcome);
        } else setResult(null);
      } catch (error) {
        if (!controller.signal.aborted) setFailure(error instanceof Error ? error.message : "test_service_unavailable");
      } finally { if (!controller.signal.aborted) setRefreshing(false); }
    })();
    return () => controller.abort();
  }, [revision]);

  const price = attempt?.intent || catalogue?.prices.find(item => item.id === selected);
  const terminal = stripeTestTerminal(result);
  const locked = busy || refreshing;
  const canStart = !locked && !terminal && (!attempt?.sessionId || result?.state === "open") && (!attempt || Boolean(attempt.intent));
  const amount = (value: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "NOK" }).format(value / 100);
  async function start() {
    if (!catalogue || !price || !accepted || !canStart) return;
    setBusy(true);
    setFailure("");
    try {
      const storage = browserStorage();
      const active = prepareStripeTestAttempt(storage, catalogue.scope, price);
      setAttempt(active);
      // Another tab or a previous attempt may own the slot. Never replace it or
      // submit a different offer under consent for the currently displayed one.
      if (!active.intent || active.intent.checkoutToken !== price.checkoutToken ||
          (active.sessionId && active.sessionId !== attempt?.sessionId)) {
        setAccepted(false);
        throw new Error("test_reconciliation_required");
      }
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkoutToken: active.intent.checkoutToken, accepted: true }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "test_service_unavailable");
      const url = new URL(body.url);
      if (body.mode !== "test" || body.productionCredits !== 0 || !sessionPattern.test(body.sessionId) || url.origin !== "https://checkout.stripe.com" || url.username || url.password) throw new Error("test_service_unavailable");
      setAttempt(attachStripeTestSession(storage, catalogue.scope, body.sessionId));
      window.location.assign(url.href);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "test_service_unavailable");
    } finally { setBusy(false); }
  }
  function refresh() {
    if (locked) return;
    setRefreshing(true);
    setAccepted(false);
    setResult(null);
    setRevision(value => value + 1);
  }
  function newTest() {
    if (!catalogue || !result || !terminal || locked || failure) return;
    try {
      clearTerminalStripeTestAttempt(browserStorage(), catalogue.scope, result);
      const url = new URL(window.location.href);
      url.searchParams.delete("stripe_test_session");
      url.searchParams.delete("stripe_test_cancelled");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      setAttempt(null);
      setResult(null);
      setAccepted(false);
      setCancelled(false);
      setRefreshing(true);
      setRevision(value => value + 1);
    } catch (error) { setFailure(error instanceof Error ? error.message : "test_service_unavailable"); }
  }

  if (hidden) return null;
  const errorText = failure === "test_configuration_unavailable"
    ? (en ? "Stripe test credentials are not available to this deployment." : "Stripe-testnøklene er ikke tilgjengelige i denne publiseringen.")
    : failure === "test_price_unavailable"
      ? (en ? "The selected Stripe test price is unavailable. Configure an active monthly NOK test price." : "Den valgte testprisen er utilgjengelig. Konfigurer en aktiv månedlig testpris i NOK.")
      : failure === "test_offer_changed"
        ? (en ? "This test offer changed or expired. Check any earlier attempt in Stripe before starting a new test." : "Testtilbudet er endret eller utløpt. Kontroller tidligere forsøk i Stripe før du starter en ny test.")
        : failure === "test_storage_unavailable"
          ? (en ? "Browser storage must be available before starting or retrying checkout. Enable storage for this site, then refresh. Keep any existing Stripe attempt for reconciliation." : "Nettleserlagring må være tilgjengelig før du starter eller prøver betalingen igjen. Tillat lagring for nettstedet og oppdater. Behold eventuelle eksisterende Stripe-forsøk for avstemming.")
          : failure === "test_reconciliation_required"
            ? (en ? "An earlier test needs reconciliation. Refresh its status or check it in Stripe. Changing the price cannot replace an unresolved attempt." : "En tidligere test må avstemmes. Oppdater status eller kontroller testen i Stripe. Et uavklart forsøk kan ikke erstattes ved å endre prisen.")
        : failure === "test_rate_limited"
          ? (en ? "Too many test checkout requests. Wait ten minutes and check the previous attempt before retrying." : "For mange testforespørsler. Vent ti minutter og kontroller forrige forsøk før du prøver igjen.")
          : (en ? "The test could not be verified. Check its status before retrying; no rendering credits were granted." : "Testen kunne ikke bekreftes. Kontroller status før du prøver igjen. Ingen bildeenheter er tildelt.");
  const resultText = result ? {
    confirmed: en ? "Test payment confirmed by Stripe." : "Testbetalingen er bekreftet av Stripe.",
    pending: en ? "Stripe has not confirmed a captured test payment yet." : "Stripe har ikke bekreftet en innløst testbetaling ennå.",
    open: en ? "The test checkout is still open." : "Testbetalingen er fortsatt åpen.",
    expired: en ? "The test checkout expired." : "Testbetalingen er utløpt.",
    refunded: en ? "Stripe reports a test refund." : "Stripe rapporterer en testrefusjon.",
  }[result.state] : "";
  return (
    <section className="ac-card" aria-labelledby="stripe-test-title">
      <p className="eyebrow">{en ? "TEST MODE" : "TESTMODUS"}</p>
      <h2 id="stripe-test-title">{en ? "Test Stripe checkout" : "Test Stripe-betaling"}</h2>
      <p>{en ? "Use Stripe test payment details. No real money is collected, and this test adds no rendering credits or provider allowance." : "Bruk Stripes testbetalingsopplysninger. Ingen ekte penger belastes. Testen gir ingen bildeenheter eller leverandørkvote."}</p>
      {failure && <p role="alert">{errorText}</p>}
      {refreshing && <p role="status">{en ? "Checking the catalogue and previous test…" : "Kontrollerer katalogen og forrige test …"}</p>}
      {cancelled && <p role="status">{en ? "You returned from test checkout. Payment status is checked separately." : "Du er tilbake fra testbetalingen. Betalingsstatus kontrolleres separat."}</p>}
      {result && <p role="status">{resultText} {amount(result.amount)} · {en ? "Test amount · 0 production credits" : "Testbeløp · 0 bildeenheter"}</p>}
      {result?.state === "confirmed" && result.documents && <p>{en ? "Stripe sandbox documents" : "Dokumenter fra Stripe-sandkassen"}<ProviderDocumentLinks documents={result.documents} locale={locale} test /></p>}
      {attempt && !result && !refreshing && <p role="status">{en ? "An earlier test is retained. Retrying uses that same checkout intent; no new attempt is created while its result is unknown." : "En tidligere test er bevart. Et nytt forsøk bruker samme betalingsforespørsel. Ingen ny test opprettes mens resultatet er ukjent."}</p>}
      {catalogue && !catalogue.prices.length && <p>{en ? "No eligible monthly NOK price was found in the sandbox catalogue. Add a test price there or select one with Stripe_Test_Price_Id." : "Ingen gyldig månedlig NOK-pris ble funnet i testkatalogen. Opprett en testpris der eller velg en med Stripe_Test_Price_Id."}</p>}
      {price && <>
        <label>{en ? "Sandbox price" : "Pris i sandkassen"}{" "}
          <select value={price.id} disabled={locked || Boolean(attempt)} onChange={event => { setSelected(event.target.value); setAccepted(false); }}>
            {(attempt?.intent ? [attempt.intent] : catalogue!.prices).map(item => <option key={item.id} value={item.id}>{item.title} · {amount(item.amount)} / {en ? "month (test)" : "måned (test)"}</option>)}
          </select>
        </label>
        <p>{en ? "This is the configured sandbox price, not an approved live subscription offer." : "Dette er den konfigurerte testprisen, ikke et godkjent abonnementstilbud for ekte betaling."}</p>
        <label><input type="checkbox" checked={accepted} disabled={!canStart} onChange={event => setAccepted(event.target.checked)} />{" "}
          {en ? `I agree to test a monthly Stripe subscription at ${amount(price.amount)} with no real charge or rendering entitlement.` : `Jeg godtar å teste et månedlig Stripe-abonnement på ${amount(price.amount)} uten ekte belastning eller bildeenheter.`}
        </label>
        <p><button type="button" disabled={!accepted || !canStart} onClick={start}>{busy ? (en ? "Opening test checkout…" : "Åpner testbetaling …") : attempt ? (en ? "Resume the same test checkout" : "Gjenoppta samme testbetaling") : (en ? "Open Stripe test checkout" : "Åpne Stripe-testbetaling")}</button></p>
      </>}
      {terminal && <p>{en ? "This result has been checked with Stripe. You can explicitly prepare a new test; an existing test subscription remains in Stripe until you stop it there." : "Resultatet er kontrollert med Stripe. Du kan velge å klargjøre en ny test. Et eksisterende testabonnement blir værende i Stripe til du avslutter det der."}{" "}
        <button type="button" disabled={locked || Boolean(failure)} onClick={newTest}>{en ? "Prepare a new test" : "Klargjør en ny test"}</button>
      </p>}
      <button type="button" disabled={locked} onClick={refresh}>{en ? "Refresh test status" : "Oppdater teststatus"}</button>
      <p className="ac-help">{en ? "This checks hosted checkout and its payment result. Manage the test subscription in Stripe's sandbox. Automatic renewal handling, webhook delivery and production credit accounting are outside this test." : "Dette tester betalingsskjemaet og resultatet. Administrer testabonnementet i Stripe-sandkassen. Automatisk behandling av fornyelser, webhooks og bildeenheter for ekte betaling inngår ikke i denne testen."}</p>
    </section>
  );
}
