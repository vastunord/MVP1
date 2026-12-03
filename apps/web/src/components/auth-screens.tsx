"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import "./auth-actions.css";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { productionAccountOrigin } from "@/lib/auth-navigation";
import { publicHref, type Locale } from "@/lib/i18n";
import { studioAuthQuery, studioReturn } from "@/lib/studio-return";
import type { OAuthProvider } from "@/server/auth-readiness";

const providerNames = { google: "Google", github: "GitHub", apple: "Apple" };

type Mode =
  | "login"
  | "signup"
  | "forgot-password"
  | "reset-password"
  | "verify-email"
  | "onboarding";
export function AuthScreen({
  locale,
  mode,
  enabled,
  providers,
  operatorOnly = false,
}: {
  locale: Locale;
  mode: Mode;
  enabled: boolean;
  providers: OAuthProvider[];
  operatorOnly?:boolean;
}) {
  const en = locale === "en";
  const mainRef = useRef<HTMLElement>(null);
  const [safeScroll, setSafeScroll] = useState(false);
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const update = () => {
      if (!window.matchMedia("(max-width: 767px) and (min-height: 500px)").matches) {
        main.style.removeProperty("--auth-safe-height");
        setSafeScroll(false);
        return;
      }
      const top = main.getBoundingClientRect().top + window.scrollY;
      const docks = [...document.querySelectorAll(".vn-cookie-dock, .vn-prana-dock, .vn-newsletter-dock")];
      const dockTop = Math.min(window.innerHeight, ...docks.map((dock) => dock.getBoundingClientRect().top));
      main.style.setProperty("--auth-safe-height", `${Math.max(120, dockTop - top - 12)}px`);
      setSafeScroll(true);
    };
    const header = document.querySelector(".vg-header");
    const notice = document.querySelector(".notice");
    const dock = document.querySelector(".vn-visitor-dock");
    const observer = new ResizeObserver(update);
    if (header) observer.observe(header, { box: "border-box" });
    if (notice) observer.observe(notice, { box: "border-box" });
    if (dock) observer.observe(dock, { box: "border-box" });
    window.addEventListener("resize", update);
    const frame = requestAnimationFrame(update);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("resize", update); };
  }, []);
  const router = useRouter();
  const query = useSearchParams();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const [verificationAddress, setVerificationAddress] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [retryAfter, setRetryAfter] = useState(0);
  useEffect(() => {
    if (!retryAfter) return;
    const timer = window.setTimeout(() => setRetryAfter(n => Math.max(0, n - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [retryAfter]);
  const [needsCanonicalOrigin, setNeedsCanonicalOrigin] = useState(false);
  function checkAuthError(error: { code?: string; status?: number } | null) {
    if (!error) return;
    setNeedsVerification(error.code === "EMAIL_NOT_VERIFIED");
    const wrongOrigin = ["INVALID_ORIGIN", "INVALID_CALLBACK_URL", "INVALID_REDIRECT_URL", "INVALID_ERROR_CALLBACK_URL", "INVALID_NEW_USER_CALLBACK_URL"].includes(error.code ?? "");
    setNeedsCanonicalOrigin(wrongOrigin);
    if (wrongOrigin) throw new Error(en
      ? "Open VastuNord's main address to sign in or recover your account."
      : "Åpne VastuNords hovedadresse for å logge inn eller gjenopprette kontoen din.");
    const failures: Record<string, [string, string]> = {
      ACCEPTANCE_INVITATION_REQUIRED: ["This test is available to invited participants.", "Denne testen er tilgjengelig for inviterte deltakere."],
      INVALID_EMAIL_OR_PASSWORD: ["The email or password is incorrect.", "E-postadressen eller passordet er feil."],
      EMAIL_NOT_VERIFIED: ["Verify your email before signing in.", "Bekreft e-posten din før du logger inn."],
      INVALID_TOKEN: ["This link is invalid or expired.", "Lenken er ugyldig eller utløpt."],
      TOKEN_EXPIRED: ["This link has expired.", "Lenken er utløpt."],
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: ["If you already have an account, sign in.", "Logg inn hvis du allerede har en konto."],
    };
    const copy = failures[error.code || ""] ?? (error.status === 429
      ? ["Too many attempts. Please wait and try again.", "For mange forsøk. Vent litt og prøv igjen."]
      : ["The request could not be completed. Please try again.", "Forespørselen kunne ikke fullføres. Prøv igjen."]);
    throw new Error(copy[en ? 0 : 1]);
  }
  const roomUpload = query.get("intent") === "room-upload";
  const destination = studioReturn(query.get("returnTo"));
  const intent = studioAuthQuery(roomUpload, destination);
  const workspaceEntry = roomUpload
    ? "/app/tools/room-reimagination#source-image"
    : destination ?? "/app";
  const href = (path: string) => {
    const localized = publicHref(path, locale);
    return intent
      ? localized + (path.includes("?") ? "&" : "?") + intent
      : localized;
  };

  async function sendVerification(address: string) {
    const result = await authClient.sendVerificationEmail({
      email: address, callbackURL: href("/login?verified=1"),
      fetchOptions: {
        headers: { "x-vn-locale": locale },
        onError: ({ response }) => {
          if (response.status !== 429) return;
          const seconds = Number(response.headers.get("retry-after"));
          if (Number.isFinite(seconds) && seconds > 0) setRetryAfter(Math.ceil(seconds));
        },
      },
    });
    checkAuthError(result.error);
    setMessage(en ? "If this address can receive a verification link, check your inbox and spam folder." : "Hvis adressen kan motta en bekreftelseslenke, sjekk innboksen og søppelposten.");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enabled || pending) return;
    setPending(true);
    setError("");
    setNeedsVerification(false);
    setNeedsCanonicalOrigin(false);
    setMessage("");
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "");
    const address = String(data.get("email") || "");
    const password = String(data.get("password") || "");
    try {
      if (mode === "signup") {
        const result = await authClient.signUp.email({
          name,
          email: address,
          password,
          callbackURL: href("/login?verified=1"),
          fetchOptions: { headers: { "x-vn-locale": locale } },
        });
        checkAuthError(result.error);
        setVerificationAddress(address);
        setMessage(
          en
            ? "Check your inbox and spam folder. Open the verification email to finish signing up."
            : "Sjekk innboksen og søppelposten. Åpne bekreftelsesmeldingen for å fullføre registreringen.",
        );
      } else if (mode === "login") {
        const result = await authClient.signIn.email({
          email: address,
          password,
        });
        checkAuthError(result.error);
        router.push(workspaceEntry);
        router.refresh();
      } else if (mode === "forgot-password") {
        const result = await authClient.requestPasswordReset({
          email: address,
          redirectTo: href("/reset-password"),
          fetchOptions: { headers: { "x-vn-locale": locale } },
        });
        checkAuthError(result.error);
        setMessage(
          en
            ? "If an account uses this address, check your inbox and spam folder for a reset link. Check the address above to request another link."
            : "Hvis adressen er knyttet til en konto, sjekk innboksen og søppelposten. Kontroller adressen ovenfor for å be om en ny lenke.",
        );
      } else if (mode === "reset-password") {
        const token = query.get("token");
        if (!token)
          throw new Error(
            en
              ? "Recovery link is invalid or expired."
              : "Lenken er ugyldig eller utløpt.",
          );
        const result = await authClient.resetPassword({
          newPassword: password,
          token,
        });
        checkAuthError(result.error);
        setMessage(
          en
            ? "Password updated. Sign in again."
            : "Passordet er oppdatert. Logg inn på nytt.",
        );
      } else if (mode === "verify-email") {
        await sendVerification(address);
      } else if (mode === "onboarding") {
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const skipNaming = submitter instanceof HTMLButtonElement && submitter.value === "skip";
        const response = await fetch("/api/workspaces/personal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: skipNaming ? (en ? "My workspace" : "Mitt arbeidsområde") : name }),
        });
        if (!response.ok)
          throw new Error(
            en
              ? "Studio could not be set up."
              : "Studio kunne ikke opprettes.",
          );
        router.push(skipNaming && !intent ? "/app/library" : workspaceEntry);
        router.refresh();
      }
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : en
            ? "Request failed."
            : "Forespørselen feilet.",
      );
    } finally {
      setPending(false);
    }
  }

  const titles = en
    ? {
        login: "Sign in",
        signup: "Create account",
        "forgot-password": "Recover your account",
        "reset-password": "Choose a new password",
        "verify-email": "Verify your email",
        onboarding: "Set up Studio",
      }
    : {
        login: "Logg inn",
        signup: "Opprett konto",
        "forgot-password": "Tilbakestill passord",
        "reset-password": "Velg nytt passord",
        "verify-email": "Bekreft e-post",
        onboarding: "Opprett Studio",
      };
  return (
    <main id="main" ref={mainRef} className="container page-pad auth-layout" tabIndex={0} aria-label={titles[mode]} aria-describedby={safeScroll ? "auth-scroll-hint" : undefined}>
      <div>
        {safeScroll && <p id="auth-scroll-hint" className="small">{en ? "Scroll to view the form." : "Rull for å se skjemaet."}</p>}
        <p className="eyebrow">VASTU NORD / {en ? "YOUR SPACE" : "DITT ROM"}</p>
        <h1>{titles[mode]}</h1>
        <p>
          {en
            ? "Your projects and images stay private. Public sharing requires a separate choice and review."
            : "Prosjektene og bildene dine er private. Offentlig deling krever et eget valg og godkjenning."}
        </p>
      </div>
      <section className="auth-panel" aria-label={titles[mode]}>
        {!enabled && (
          <p role="status">
            {en
              ? "Account services are not connected yet. No information is being collected."
              : "Kontotjenester er ikke koblet til ennå. Ingen informasjon samles inn."}
          </p>
        )}
        {query.get("verified") === "1" && !query.has("error") && mode === "login" && (
          <p role="status">
            {en
              ? "If you verified your email, you can now try signing in."
              : "Hvis du har bekreftet e-posten, kan du nå prøve å logge inn."}
          </p>
        )}
        {query.get("verified") === "1" && query.has("error") && mode === "login" && (
          <p role="alert">{en ? "This verification link is invalid or expired." : "Bekreftelseslenken er ugyldig eller utløpt."} <Link href={href("/verify-email")}>{en ? "Request a new link" : "Be om en ny lenke"}</Link></p>
        )}
        {mode === "reset-password" && (!query.get("token") || query.has("error")) && (
          <p role="alert">{en ? "This recovery link is invalid or expired." : "Gjenopprettingslenken er ugyldig eller utløpt."} <Link href={href("/forgot-password")}>{en ? "Request a new link" : "Be om en ny lenke"}</Link></p>
        )}
        {mode === "login" && query.get("oauth") === "incomplete" && (
          <p role="alert">
            {["account_not_linked", "verify_email_then_link_google"].includes(query.get("error") ?? "")
              ? (en ? "Sign in with your verified email first, then connect Google in Account settings." : "Logg inn med bekreftet e-post først, og koble til Google i kontoinnstillingene.")
              : en
              ? "Sign-in was not completed. Try again or sign in with your email."
              : "Innloggingen ble ikke fullført. Prøv igjen eller logg inn med e-post."}
          </p>
        )}
        {(mode === "login" || mode === "signup") && !verificationAddress && enabled && providers.map((provider) => (
          <button
            key={provider}
            type="button"
            className="button auth-provider-action"
            disabled={pending}
            onClick={async () => {
              setPending(true);
              setError("");
              setNeedsCanonicalOrigin(false);
              try {
                const result = await authClient.signIn.social({
                  provider, callbackURL: workspaceEntry, errorCallbackURL: href("/login?oauth=incomplete"),
                  ...(operatorOnly ? {requestSignUp:false} : {}),
                });
                checkAuthError(result.error);
              } catch (failure) {
                setError(failure instanceof Error && failure.message
                  ? failure.message
                  : en ? "Sign-in could not be started. Please try again." : "Innloggingen kunne ikke startes. Prøv igjen.");
              } finally {
                setPending(false);
              }
            }}
          >
            {en ? "Continue with " : "Fortsett med "}{providerNames[provider]}
          </button>
        ))}
        {(mode === "login" || mode === "signup") && enabled && providers.length > 0 && !verificationAddress && (
          <p className="auth-method-divider">{en ? "or continue with email" : "eller fortsett med e-post"}</p>
        )}
        <form hidden={Boolean(verificationAddress)} onSubmit={submit} className="auth-form">
          {(mode === "signup" || mode === "onboarding") && (
            <label>
              {mode === "onboarding"
                ? en
                  ? "Studio name"
                  : "Navn på Studio"
                : en
                  ? "Your name"
                  : "Ditt navn"}
              <input
                name="name"
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
                disabled={!enabled || pending}
              />
            </label>
          )}
          {["signup", "login", "forgot-password", "verify-email"].includes(
            mode,
          ) && (
            <label>
              {en ? "Email" : "E-post"}
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={!enabled || pending}
              />
            </label>
          )}
          {["signup", "login", "reset-password"].includes(mode) && (
            <label>
              {en ? "Password" : "Passord"}
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                aria-describedby={mode === "login" ? undefined : "password-length"}
                maxLength={mode === "login" ? undefined : 128}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                required
                minLength={mode === "login" ? 1 : 12}
                disabled={!enabled || pending}
              />
            </label>
          )}
          {["login", "signup", "reset-password"].includes(mode) && <div className="auth-password-tools">
            {mode !== "login" && <small id="password-length">{en ? "Use 12–128 characters." : "Bruk 12–128 tegn."}</small>}
            <button type="button" aria-pressed={showPassword} onClick={() => setShowPassword(shown => !shown)}>
              {showPassword ? (en ? "Hide password" : "Skjul passord") : (en ? "Show password" : "Vis passord")}
            </button>
          </div>}
          <button
            className="button primary"
            type="submit"
            disabled={!enabled || pending || (mode === "verify-email" && retryAfter > 0) || (mode === "reset-password" && (!query.get("token") || query.has("error")))}
          >
            {pending ? (en ? "Please wait…" : "Vennligst vent…") : titles[mode]}
          </button>
          {mode === "onboarding" && (
            <button type="submit" value="skip" className="button" formNoValidate disabled={!enabled || pending}>
              {en ? "Skip for now" : "Hopp over nå"}
            </button>
          )}
        </form>
        {message && <p role="status">{message}</p>}
        {verificationAddress && <div className="auth-verification-actions">
          <p>{verificationAddress}</p>
          <button className="button primary" disabled={pending || retryAfter > 0} onClick={async () => {
            setPending(true); setError("");
            try { await sendVerification(verificationAddress); }
            catch (err) { setError(err instanceof Error ? err.message : (en ? "Try again." : "Prøv igjen.")); }
            finally { setPending(false); }
          }}>{en ? "Resend verification email" : "Send bekreftelsen på nytt"}</button>
          <button className="button" disabled={pending} onClick={() => {setVerificationAddress(""); setMessage(""); setError("");}}>
            {en ? "Use another address" : "Bruk en annen adresse"}
          </button>
        </div>}
        {retryAfter > 0 && <p>{en ? "Try again in" : "Prøv igjen om"} {retryAfter} s</p>}
        {error && <p role="alert">{error}{" "}<Link href={publicHref("/contact", locale)+"?topic=support#contact-form"}>{en ? "Contact support" : "Kontakt brukerstøtte"}</Link></p>}
        {needsCanonicalOrigin && (
          <p><a href={productionAccountOrigin + href(mode === "forgot-password" ? "/forgot-password" : "/login")}>
            {en ? "Continue at vastunord-web.vercel.app" : "Fortsett på vastunord-web.vercel.app"}
          </a></p>
        )}
        {mode === "login" && (
          <>
            {needsVerification &&
              <p><Link href={href("/verify-email")}>{en ? "Request a verification link" : "Be om en bekreftelseslenke"}</Link></p>}
            <p>
              <Link href={href("/forgot-password")}>
                {en ? "Forgot password?" : "Glemt passord?"}
              </Link>
            </p>
            {!operatorOnly && <p>
              <Link href={href("/signup")}>
                {en ? "Create account" : "Opprett konto"}
              </Link>
            </p>}
          </>
        )}
        {mode === "signup" && (
          <p>
            <Link href={href("/login")}>
              {en ? "Already have an account?" : "Har du allerede en konto?"}
            </Link>
          </p>
        )}
        {["forgot-password", "reset-password", "verify-email"].includes(
          mode,
        ) && (
          <p>
            <Link href={href("/login")}>
              {en ? "Back to sign in" : "Tilbake til innlogging"}
            </Link>
          </p>
        )}
        <p className="small">
          {en
            ? "Account email is used for verification and recovery. Your media stays private until you explicitly approve each publication."
            : "E-post brukes til bekreftelse og gjenoppretting. Mediene dine forblir private til du godkjenner hver publisering."}
        </p>
      </section>
    </main>
  );
}
