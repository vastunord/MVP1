"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { clearMayaDrafts } from "@/lib/maya-drafts";
import type { Locale } from "@/lib/i18n";

type Project = {
  id: string;
  name: string;
  description: string | null;
  archivedAt: string | null;
};
export function ProjectsScreen({
  locale,
  projectId,
  enabled,
}: {
  locale: Locale;
  projectId?: string;
  enabled: boolean;
}) {
  const en = locale === "en",
    router = useRouter();
  const [rows, setRows] = useState<Project[]>([]);
  const [archived, setArchived] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<Project | null>(null);
  async function load() {
    if (!enabled) return;
    const response = await fetch(
      projectId
        ? `/api/projects/${encodeURIComponent(projectId)}`
        : `/api/projects?archived=${archived}`,
      { cache: "no-store" },
    );
    if (!response.ok) {
      setMessage(
        en ? "Projects are unavailable." : "Prosjektene er ikke tilgjengelige.",
      );
      return;
    }
    if (projectId) setSelected(await response.json());
    else setRows(await response.json());
  }
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const path = projectId
      ? `/api/projects/${encodeURIComponent(projectId)}`
      : `/api/projects?archived=${archived}`;
    void fetch(path, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unavailable");
        return response.json();
      })
      .then((data) => {
        if (cancelled) return;
        if (projectId) setSelected(data);
        else setRows(data);
      })
      .catch(() => {
        if (!cancelled)
          setMessage(
            en
              ? "Projects are unavailable."
              : "Prosjektene er ikke tilgjengelige.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, archived, enabled, en]);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setMessage("");
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name") || "");
    const response = await fetch("/api/projects", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({ name }),
    });
    if (response.ok) {
      form.reset();
      await load();
    } else
      setMessage(
        en
          ? "Project could not be created."
          : "Prosjektet kunne ikke opprettes.",
      );
    setPending(false);
  }
  async function change(
    action: "archive" | "restore" | "delete" | "update",
    values: Record<string, string> = {},
  ) {
    if (!selected || pending) return;
    if (action === "delete" && values.confirmation !== selected.name) {
      setMessage(
        en
          ? "Type the project name to confirm."
          : "Skriv prosjektnavnet for å bekrefte.",
      );
      return;
    }
    setPending(true);
    setMessage("");
    const response = await fetch(
      `/api/projects/${encodeURIComponent(selected.id)}`,
      {
        method: action === "delete" ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "update"
            ? values
            : action === "delete"
              ? values
              : { action },
        ),
      },
    );
    if (response.ok) {
      if (action === "delete") router.push("/app/projects");
      else setSelected(await response.json());
      router.refresh();
    } else
      setMessage(en ? "Change was not saved." : "Endringen ble ikke lagret.");
    setPending(false);
  }
  return (
    <>
      <p className="eyebrow">VASTU NORD STUDIO</p>
      <h1>{en ? "Projects" : "Prosjekter"}</h1>
      {!enabled ? (
        <section className="empty-section">
          <p>
            {en
              ? "Private projects are not connected yet. No data is stored."
              : "Private prosjekter er ikke koblet til ennå. Ingen data lagres."}
          </p>
        </section>
      ) : projectId ? (
        <section className="empty-section">
          <Link href="/app/projects">
            <span aria-hidden="true">← </span>{en ? "All projects" : "Alle prosjekter"}
          </Link>
          {selected && (
            <>
              <h2>{selected.name}</h2>
              {!selected.archivedAt && (
                <Link className="button" href={"/app/my-studio?project=" + encodeURIComponent(selected.id)}>
                  {en ? "View project images" : "Vis prosjektbilder"}
                </Link>
              )}
              <p>{selected.description}</p>
              <p>
                {selected.archivedAt
                  ? en
                    ? "Archived"
                    : "Arkivert"
                  : en
                    ? "Private project"
                    : "Privat prosjekt"}
              </p>
              <form
                className="auth-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  void change("update", {
                    name: String(data.get("name")),
                    description: String(data.get("description")),
                  });
                }}
              >
                <label>
                  {en ? "Name" : "Navn"}
                  <input
                    name="name"
                    defaultValue={selected.name}
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </label>
                <label>
                  {en ? "Description" : "Beskrivelse"}
                  <textarea
                    name="description"
                    defaultValue={selected.description ?? ""}
                    maxLength={1000}
                  />
                </label>
                <button className="button" disabled={pending}>
                  {en ? "Save details" : "Lagre detaljer"}
                </button>
              </form>
              <button
                className="button"
                disabled={pending}
                onClick={() =>
                  void change(selected.archivedAt ? "restore" : "archive")
                }
              >
                {selected.archivedAt
                  ? en
                    ? "Restore"
                    : "Gjenopprett"
                  : en
                    ? "Archive"
                    : "Arkiver"}
              </button>
              <details>
                <summary>{en ? "Delete project" : "Slett prosjekt"}</summary>
                <form
                  className="auth-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void change("delete", {
                      confirmation: String(
                        new FormData(event.currentTarget).get("confirmation"),
                      ),
                    });
                  }}
                >
                  <p>
                    {en
                      ? "Type the project name to confirm. The project will be hidden; stored media follows its separate retention policy."
                      : "Skriv prosjektnavnet for å bekrefte. Prosjektet skjules; lagrede medier følger egne regler for oppbevaring."}
                  </p>
                  <label>
                    {en ? "Project name" : "Prosjektnavn"}
                    <input name="confirmation" required />
                  </label>
                  <button className="button" disabled={pending}>
                    {en ? "Delete project" : "Slett prosjekt"}
                  </button>
                </form>
              </details>
              <Link className="button" href="/app/">
                {en ? "Try Studio for free" : "Prøv Studio gratis"}
              </Link>
            </>
          )}
        </section>
      ) : (
        <>
          <form className="auth-form" onSubmit={create}>
            <label>
              {en ? "New project name" : "Navn på nytt prosjekt"}
              <input
                name="name"
                required
                minLength={2}
                maxLength={100}
                disabled={pending}
              />
            </label>
            <button className="button primary" disabled={pending}>
              {en ? "Create project" : "Opprett prosjekt"}
            </button>
          </form>
          <button className="button" onClick={() => setArchived(!archived)}>
            {archived
              ? en
                ? "Active projects"
                : "Aktive prosjekter"
              : en
                ? "Archived projects"
                : "Arkiverte prosjekter"}
          </button>
          <section className="empty-section">
            <h2>
              {archived
                ? en
                  ? "Archived"
                  : "Arkivert"
                : en
                  ? "Your projects"
                  : "Dine prosjekter"}
            </h2>
            {rows.length ? (
              <ul>
                {rows.map((row) => (
                  <li key={row.id}>
                    <Link href={`/app/projects/${encodeURIComponent(row.id)}`}>
                      {row.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                {en ? "No projects here yet." : "Ingen prosjekter her ennå."}
              </p>
            )}
          </section>
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </>
  );
}

export function AccountScreen({
  locale,
  enabled,
  googleLink,
  initialName,
  initialEmail,
  emailVerified,
  hasPassword,
}: {
  locale: Locale;
  enabled: boolean;
  googleLink?: "linked" | "available";
  initialName?: string;
  initialEmail?: string;
  emailVerified?: boolean;
  hasPassword?: boolean;
}) {
  const en = locale === "en";
  const t = (nb: string, english: string) => (en ? english : nb);
  const router = useRouter();
  const [message, setMessage] = useState<{
    text: string;
    error?: boolean;
  } | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const linkFailed = useSearchParams().get("google") === "incomplete";
  async function runAction(kind: string, action: () => Promise<void>) {
    if (pending) return;
    setPending(kind);
    setMessage(null);
    try {
      await action();
    } catch {
      setMessage({
        text: t(
          "Handlingen kunne ikke fullføres. Prøv igjen.",
          "This action could not be completed. Please try again.",
        ),
        error: true,
      });
    } finally {
      setPending(null);
    }
  }
  function connectGoogle() {
    void runAction("google", async () => {
      const result = await authClient.linkSocial({
        provider: "google",
        callbackURL: "/app/settings",
        errorCallbackURL: "/app/settings?google=incomplete",
      });
      if (result.error)
        setMessage({
          text: t(
            "Google kunne ikke kobles til. Logg inn igjen og prøv på nytt.",
            "Google could not be connected. Sign in again and retry.",
          ),
          error: true,
        });
    });
  }
  function updateName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(
      new FormData(event.currentTarget).get("name") || "",
    ).trim();
    void runAction("name", async () => {
      const result = await authClient.updateUser({ name });
      setMessage({
        text: result.error
          ? t("Navnet kunne ikke oppdateres.", "Name could not be updated.")
          : t("Navnet er oppdatert.", "Name updated."),
        error: Boolean(result.error),
      });
      if (!result.error) router.refresh();
    });
  }
  function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void runAction("password", async () => {
      const result = await authClient.changePassword({
        currentPassword: String(data.get("currentPassword")),
        newPassword: String(data.get("newPassword")),
        revokeOtherSessions: true,
      });
      setMessage({
        text: result.error
          ? t("Passordet kunne ikke endres.", "Password could not be changed.")
          : t(
              "Passordet er endret; andre økter ble avsluttet.",
              "Password changed; other sessions were revoked.",
            ),
        error: Boolean(result.error),
      });
      if (!result.error) form.reset();
    });
  }
  function requestDeletion() {
    void runAction("deletion", async () => {
      const response = await fetch("/api/account/deletion-request", {
        method: "POST",
      });
      if (response.status === 403) {
        setMessage({
          text: t(
            "Logg ut og inn igjen før du ber om sletting.",
            "Sign out and sign in again before requesting deletion.",
          ),
          error: true,
        });
        return;
      }
      if (response.ok) {
        try {
          clearMayaDrafts(sessionStorage);
        } catch {
          /* Storage may be unavailable. */
        }
      }
      setMessage({
        text: response.ok
          ? t(
              "Forespørselen er registrert. Den gjennomgås før sletting.",
              "Request recorded. Support will review it before any deletion.",
            )
          : t(
              "Forespørselen kunne ikke registreres.",
              "Request could not be recorded.",
            ),
        error: !response.ok,
      });
    });
  }
  function signOut(everywhere: boolean) {
    void runAction(everywhere ? "sessions" : "signout", async () => {
      const result = everywhere
        ? await authClient.revokeSessions()
        : await authClient.signOut();
      if (result.error) {
        setMessage({
          text: t(
            "Utloggingen mislyktes. Prøv igjen.",
            "Sign-out failed. Try again.",
          ),
          error: true,
        });
        return;
      }
      try {
        clearMayaDrafts(sessionStorage);
      } catch {
        /* Storage may be unavailable. */
      }
      router.replace(en ? "/en" : "/");
      router.refresh();
    });
  }
  return (
    <article className="ac-workspace ac-security">
      <header className="ac-card ac-security-header">
        <p className="eyebrow">
          {t("Din private konto", "Your private account")}
        </p>
        <h1>{t("Kontoinnstillinger", "Account settings")}</h1>
        <p>
          {t(
            "Administrer innlogging, aktive økter og kontodata på ett sted.",
            "Manage sign-in, sessions and account data in one place.",
          )}
        </p>
      </header>
      <nav
        className="ac-links ac-section-nav"
        aria-label={t("Min konto", "My account")}
      >
        <Link href="/app/dashboard">{t("Oversikt", "Overview")}</Link>
        <Link href="/app/profile">{t("Min profil", "My profile")}</Link>
        <Link href="/app/profile#profile-preferences">
          {t("Innstillinger", "Preferences")}
        </Link>
        <Link href="/app/settings" aria-current="page">
          {t("Sikkerhet", "Security")}
        </Link>
      </nav>
      {message && (
        <p
          className={
            "ac-feedback" + (message.error ? " ac-feedback-error" : "")
          }
          role={message.error ? "alert" : "status"}
        >
          {message.text}
        </p>
      )}
      {!enabled ? (
        <section className="ac-card">
          <p>
            {t(
              "Kontotjenester er ikke konfigurert.",
              "Account services are not configured.",
            )}
          </p>
        </section>
      ) : (
        <>
          <div className="ac-security-grid">
            <section
              className="ac-card"
              aria-labelledby="account-identity-title"
            >
              <p className="eyebrow">
                {t("Personopplysninger", "Personal information")}
              </p>
              <h2 id="account-identity-title">
                {t("Din konto", "Your account")}
              </h2>
              {initialEmail && (
                <dl className="ac-details">
                  <div className="ac-details-wide">
                    <dt>{t("E-post", "Email")}</dt>
                    <dd>
                      {initialEmail}
                      {emailVerified !== undefined && (
                        <span className="ac-status">
                          {emailVerified
                            ? t("Bekreftet", "Verified")
                            : t("Ubekreftet", "Unverified")}
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>
              )}
              <form className="auth-form ac-profile-form" onSubmit={updateName}>
                <label>
                  {t("Visningsnavn", "Display name")}
                  <input
                    name="name"
                    defaultValue={initialName}
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                    disabled={Boolean(pending)}
                  />
                </label>
                <div className="ac-form-actions">
                  <button className="button" disabled={Boolean(pending)}>
                    {pending === "name"
                      ? t("Lagrer…", "Saving…")
                      : t("Oppdater navn", "Update name")}
                  </button>
                  <Link href="/app/profile">
                    {t("Rediger hele profilen", "Edit full profile")}{" "}
                    <span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </form>
              <p className="ac-privacy-note">
                {t(
                  "Kontoen og prosjektene dine er private.",
                  "Your account and projects are private.",
                )}
              </p>
            </section>
            <section className="ac-card" aria-labelledby="account-signin-title">
              <p className="eyebrow">{t("Tilgang", "Access")}</p>
              <h2 id="account-signin-title">
                {t("Innloggingsmetoder", "Sign-in methods")}
              </h2>
              {googleLink && (
                <div className="ac-signin-method">
                  <div>
                    <strong>Google</strong>
                    <p>
                      {googleLink === "linked"
                        ? t("Google er tilkoblet.", "Google is connected.")
                        : t(
                            "Koble til med samme bekreftede e-post som Studio-kontoen din.",
                            "Connect using the same verified email as your Studio account.",
                          )}
                    </p>
                  </div>
                  {googleLink === "available" ? (
                    <button
                      type="button"
                      disabled={Boolean(pending)}
                      onClick={connectGoogle}
                    >
                      {pending === "google"
                        ? t("Kobler til…", "Connecting…")
                        : t("Koble til Google", "Connect Google")}
                    </button>
                  ) : (
                    <span className="ac-status">
                      {t("Tilkoblet", "Connected")}
                    </span>
                  )}
                </div>
              )}
              {linkFailed && (
                <p role="alert" className="ac-feedback ac-feedback-error">
                  {t(
                    "Google ble ikke tilkoblet. Bruk samme bekreftede e-post som Studio-kontoen.",
                    "Google was not connected. Use the same verified email as your Studio account.",
                  )}
                </p>
              )}
              {hasPassword === false ? (
                <div className="ac-signin-method">
                  <div>
                    <strong>
                      {t("E-post og passord", "Email and password")}
                    </strong>
                    <p>
                      {t(
                        "Passordinnlogging er ikke aktivert for denne kontoen.",
                        "Password sign-in is not enabled for this account.",
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <details className="ac-security-disclosure">
                  <summary>{t("Endre passord", "Change password")}</summary>
                  <p className="ac-help">
                    {t(
                      "Andre økter avsluttes når du endrer passordet.",
                      "Changing your password signs out your other sessions.",
                    )}
                  </p>
                  <form
                    className="auth-form ac-profile-form"
                    onSubmit={changePassword}
                  >
                    <label>
                      {t("Nåværende passord", "Current password")}
                      <input
                        name="currentPassword"
                        type="password"
                        autoComplete="current-password"
                        required
                        disabled={Boolean(pending)}
                      />
                    </label>
                    <label>
                      {t(
                        "Nytt passord (minst 12 tegn)",
                        "New password (at least 12 characters)",
                      )}
                      <input
                        name="newPassword"
                        type="password"
                        autoComplete="new-password"
                        minLength={12}
                        required
                        disabled={Boolean(pending)}
                      />
                    </label>
                    <button className="button" disabled={Boolean(pending)}>
                      {pending === "password"
                        ? t("Oppdaterer…", "Updating…")
                        : t("Endre passord", "Change password")}
                    </button>
                  </form>
                </details>
              )}
            </section>
            <section
              className="ac-card"
              aria-labelledby="account-sessions-title"
            >
              <p className="eyebrow">{t("Sikkerhet", "Security")}</p>
              <h2 id="account-sessions-title">
                {t("Innloggede økter", "Signed-in sessions")}
              </h2>
              <p className="ac-help">
                {t(
                  "Logg ut på denne enheten, eller avslutt øktene på alle enhetene dine.",
                  "Sign out on this device, or close the sessions on all your devices.",
                )}
              </p>
              <div className="ac-form-actions">
                <button
                  type="button"
                  disabled={Boolean(pending)}
                  onClick={() => signOut(false)}
                >
                  {pending === "signout"
                    ? t("Logger ut…", "Signing out…")
                    : t("Logg ut", "Sign out")}
                </button>
                <button
                  type="button"
                  disabled={Boolean(pending)}
                  onClick={() => signOut(true)}
                >
                  {pending === "sessions"
                    ? t("Avslutter økter…", "Closing sessions…")
                    : t("Logg ut på alle enheter", "Sign out on all devices")}
                </button>
              </div>
            </section>
            <section className="ac-card" aria-labelledby="account-data-title">
              <p className="eyebrow">{t("Personvern", "Privacy")}</p>
              <h2 id="account-data-title">
                {t("Dine kontodata", "Your account data")}
              </h2>
              <p className="ac-help">
                {t(
                  "Last ned en kopi av kontodataene dine. Bilder lastes ned fra ditt private bibliotek.",
                  "Download a copy of your account data. Images can be downloaded from your private library.",
                )}
              </p>
              <div className="ac-form-actions">
                <a href="/api/account/export" download className="button">
                  {t("Last ned kontodataene mine", "Download my account data")}
                </a>
                <Link href="/app/profile#private-library">
                  {t("Åpne privat bibliotek", "Open private library")}{" "}
                  <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </section>
          </div>
          <section className="ac-card ac-sensitive-actions">
            <details className="ac-security-disclosure">
              <summary>
                {t("Be om kontosletting", "Request account deletion")}
              </summary>
              <p>
                {t(
                  "Når du ber om sletting, avsluttes alle øktene dine. Brukerstøtte følger opp slettingen av dataene dine.",
                  "Requesting deletion closes your sessions immediately. Support will process the erasure of your data.",
                )}
              </p>
              <button
                type="button"
                disabled={Boolean(pending)}
                onClick={requestDeletion}
              >
                {pending === "deletion"
                  ? t("Sender…", "Sending…")
                  : t("Send forespørsel", "Send request")}
              </button>
            </details>
          </section>
          <p className="ac-help">
            {t("Trenger du hjelp med kontoen?", "Need help with your account?")}{" "}
            <Link href={en ? "/en/contact" : "/contact"}>
              {t("Kontakt brukerstøtte", "Contact support")}
            </Link>
          </p>
        </>
      )}
    </article>
  );
}
