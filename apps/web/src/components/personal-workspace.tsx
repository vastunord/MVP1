"use client";
import Link from "next/link";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { findTool } from "@vastunord/contracts/tools";
import type { Locale } from "@/lib/i18n";
import type {
  identityFields,
  personalAllowance,
  personalWorkspace,
} from "@/server/personal-account";
import type { Prisma } from "@/generated/prisma/client";
import type { AccountChanges } from "@/lib/account-preferences";

type Identity = Prisma.UserGetPayload<{ select: typeof identityFields }>;
type Space = NonNullable<Awaited<ReturnType<typeof personalWorkspace>>>;
type Balance = Awaited<ReturnType<typeof personalAllowance>>;
export function resultHref(projectId: string, jobId: string) {
  return (
    "/app/renders?" + new URLSearchParams({ project: projectId, render: jobId })
  );
}
export function stateLabel(s: string, en: boolean) {
  const labels: Record<string, [string, string]> = {
    QUEUED: ["I kø", "Queued"],
    RUNNING: ["Pågår", "Running"],
    SUCCEEDED: ["Fullført", "Completed"],
    FAILED: ["Mislyktes", "Failed"],
    CANCELLED: ["Avbrutt", "Cancelled"],
  };
  return labels[s]?.[en ? 1 : 0] ?? s;
}
export function PrivateImage({ id, alt }: { id: string; alt: string }) {
  return (
    <Image
      unoptimized
      width={240}
      height={160}
      src={"/api/assets/" + encodeURIComponent(id) + "/download"}
      alt={alt}
    />
  );
}
export function AllowanceSummary({
  balance,
  en,
}: {
  balance: Balance;
  en: boolean;
}) {
  return (
    <div className="ac-balances">
      {[
        {
          label: en ? "Purchased allowance" : "Kjøpt kvote",
          row: balance.paid,
        },
        ...(balance.test
          ? [
              {
                label: en ? "Authorized test allowance" : "Godkjent testkvote",
                row: balance.test,
              },
            ]
          : []),
      ].map(({ label, row }) => (
        <section className="ac-card" key={label}>
          <h3>{label}</h3>
          <strong className="ac-number">{row.available}</strong>{" "}
          {en ? "available" : "tilgjengelig"}
          <p>
            {row.allocated} {en ? "allocated" : "tildelt"} · {row.used}{" "}
            {en ? "used" : "brukt"} · {row.held} {en ? "held" : "reservert"}
          </p>
          {"expires" in row && (
            <small>
              {en ? "Expires" : "Utløper"}{" "}
              {new Date(row.expires as Date).toLocaleString(
                en ? "en-GB" : "nb-NO",
                { timeZone: "Europe/Oslo" },
              )}
            </small>
          )}
        </section>
      ))}
    </div>
  );
}

export function PersonalWorkspace({
  user,
  space,
  balance,
  locale,
  profile,
}: {
  user: Identity;
  space: Space;
  balance: Balance;
  locale: Locale;
  profile: boolean;
}) {
  const en = locale === "en",
    t = (nb: string, eng: string) => (en ? eng : nb);
  const router = useRouter();
  const [edit, setEdit] = useState(false),
    [saving, setSaving] = useState(false),
    [notice, setNotice] = useState(""),
    [query, setQuery] = useState("");
  const date = (value: Date) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: "Europe/Oslo",
    }).format(new Date(value));
  async function change(values: AccountChanges | { markRead: true }) {
    setSaving(true);
    setNotice("");
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) throw Error();
      if ("preferredTheme" in values && values.preferredTheme)
        document.documentElement.dataset.theme = values.preferredTheme;
      setEdit(false);
      setNotice(t("Lagret.", "Saved."));
      router.refresh();
    } catch {
      setNotice(
        t("Kunne ikke lagre. Prøv igjen.", "Could not save. Please try again."),
      );
    } finally {
      setSaving(false);
    }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const d = new FormData(event.currentTarget);
    void change({
      name: String(d.get("name")),
      bio: String(d.get("bio")),
      profilePhotoId: String(d.get("profilePhotoId") ?? ""),
      profileCoverId: String(d.get("profileCoverId") ?? ""),
      preferredLocale: d.get("locale") as AccountChanges["preferredLocale"],
      preferredTheme: d.get("theme") as AccountChanges["preferredTheme"],
      showRenderUpdates: d.has("renders"),
      showCreditUpdates: d.has("credits"),
    });
  }
  const matches = (s: string) =>
    s.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  const assets = space.assets.filter((a) => matches(a.project?.name ?? ""));
  const agreement = user.billingAgreements[0],
    period = agreement?.charges[0];
  const paid = Boolean(
    period &&
    period.state === "PAID" &&
    period.capturedAmount === period.amount &&
    period.refundedAmount === 0 &&
    period.periodStart <= new Date() &&
    period.periodEnd > new Date(),
  );
  return (
    <article className="ac-workspace">
      <header className="ac-cover">
        {profile && user.profileCoverId && (
          <div className="ac-cover-photo">
            <PrivateImage
              id={user.profileCoverId}
              alt={t("Mitt forsidebilde", "My cover image")}
            />
          </div>
        )}
        <div className="ac-initials" aria-hidden="true">
          {user.profilePhotoId ? (
            <PrivateImage id={user.profilePhotoId} alt="" />
          ) : (
            user.name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((n) => n[0])
              .join("")
          )}
        </div>
        <div>
          <p className="eyebrow">
            {profile ? t("Privat profil", "Private profile") : space.name}
          </p>
          <h1>{user.name}</h1>
          <p>
            {user.email} ·{" "}
            {user.emailVerified
              ? t("Bekreftet", "Verified")
              : t("Ubekreftet", "Unverified")}
          </p>
          {profile && (
            <>
              <p>{user.bio}</p>
              <small>
                {t("Medlem siden", "Member since")} {date(user.createdAt)} ·{" "}
                {user.accounts.some((a) => a.providerId === "google")
                  ? t("Google tilkoblet", "Google connected")
                  : t("Google ikke tilkoblet", "Google unlinked")}
                {user.accounts.some((a) => a.providerId === "credential")
                  ? " · " + t("E-post og passord", "Email and password")
                  : ""}
              </small>
            </>
          )}
        </div>
        {profile ? (
          <button
            type="button"
            onClick={() => setEdit((v) => !v)}
            aria-expanded={edit}
          >
            {t("Rediger profil", "Edit profile")}
          </button>
        ) : (
          <Link
            className="button"
            href="/app/tools/room-reimagination#source-image"
          >
            {t("Åpne Studio", "Open Studio")}
          </Link>
        )}
      </header>
      <nav className="ac-links" aria-label={t("Min konto", "My account")}>
        {[
          ["/app/dashboard", t("Oversikt", "Overview")],
          ["/app/profile", t("Min profil", "My profile")],
          ["/app/credits", t("Kreditter", "Wallet")],
          ["/app/billing", t("Fakturering", "Billing")],
          ["/app/settings", t("Sikkerhet", "Security")],
        ].map(([url, title]) => (
          <Link key={url} href={url}>
            {title}
          </Link>
        ))}
      </nav>
      {profile && edit && (
        <form className="ac-card auth-form" onSubmit={save}>
          <label>
            {t("Navn", "Name")}
            <input
              name="name"
              defaultValue={user.name}
              minLength={2}
              maxLength={100}
              required
            />
          </label>
          <label>
            {t("Om meg", "About me")}
            <textarea
              name="bio"
              defaultValue={user.bio ?? ""}
              maxLength={280}
            />
          </label>
          {(["profilePhotoId", "profileCoverId"] as const).map((field) => (
            <label key={field}>
              {field === "profilePhotoId"
                ? t("Profilbilde", "Profile photo")
                : t("Forsidebilde", "Cover image")}
              <select name={field} defaultValue={user[field] ?? ""}>
                <option value="">{t("Bruk standard", "Use default")}</option>
                {user[field] &&
                  !space.assets.some((a) => a.id === user[field]) && (
                    <option value={user[field]}>
                      {t("Gjeldende bilde", "Current image")}
                    </option>
                  )}
                {space.assets
                  .filter((a) =>
                    ["image/jpeg", "image/png", "image/webp"].includes(
                      a.mimeType,
                    ),
                  )
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.project?.name} · {date(a.createdAt)} · {a.id.slice(-6)}
                    </option>
                  ))}
              </select>
            </label>
          ))}
          <Link href="/app/tools/room-reimagination#source-image">
            {t("Last opp et privat bilde", "Upload a private image")}
          </Link>
          <label>
            {t("Språk", "Language")}
            <select name="locale" defaultValue={user.preferredLocale ?? locale}>
              <option value="nb-NO">Norsk bokmål</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>
            {t("Utseende", "Appearance")}
            <select name="theme" defaultValue={user.preferredTheme ?? "system"}>
              <option value="system">System</option>
              <option value="light">{t("Lyst", "Light")}</option>
              <option value="dark">{t("Mørkt", "Dark")}</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              name="renders"
              defaultChecked={user.showRenderUpdates}
            />
            {t(
              "Vis jobboppdateringer i oversikten",
              "Show render updates on my dashboard",
            )}
          </label>
          <label>
            <input
              type="checkbox"
              name="credits"
              defaultChecked={user.showCreditUpdates}
            />
            {t(
              "Vis kvotevarsler i oversikten",
              "Show allowance notices on my dashboard",
            )}
          </label>
          <button className="button" disabled={saving}>
            {t("Lagre", "Save")}
          </button>
        </form>
      )}
      <p role="status">{notice}</p>
      {!profile && (
        <>
          <AllowanceSummary balance={balance} en={en} />
          <section className="ac-card">
            <h2>{t("Abonnement", "Subscription")}</h2>
            <p>
              {paid && period
                ? t("Betalt tilgang til ", "Paid access until ") +
                  date(period.periodEnd)
                : agreement
                  ? t(
                      "Ingen bekreftet betalt periode",
                      "No confirmed paid period",
                    )
                  : t("Ingen abonnement", "No subscription")}
              {agreement
                ? " · " + (agreement.provider === "vipps" ? "Vipps" : "Stripe")
                : ""}
            </p>
            <Link href="/app/billing">
              {t("Se fakturering og kvitteringer", "View billing and receipts")}
            </Link>
          </section>
          {!user.guidanceDismissed && (
            <section className="ac-card">
              <h2>
                {t("Din første visualisering", "Your first visualization")}
              </h2>
              <p>
                {t(
                  "Velg en arbeidsflyt og last opp et privat bilde. Du kan lagre arbeidet uten å navngi et prosjekt først.",
                  "Choose a workflow and upload a private image. You can save your work before naming a project.",
                )}
              </p>
              <Link href="/app/">
                {t("Velg arbeidsflyt", "Choose workflow")}
              </Link>{" "}
              ·{" "}
              <button
                disabled={saving}
                onClick={() => void change({ guidanceDismissed: true })}
              >
                {t("Hopp over", "Skip")}
              </button>
            </section>
          )}
          <section className="ac-card">
            <h2>{t("Bildejobber", "Current renders")}</h2>
            {!space.jobs.length && (
              <p>{t("Ingen bildejobber ennå.", "No renders yet.")}</p>
            )}
            {space.jobs.slice(0, 10).map((j) => (
              <Link
                className="ac-row"
                key={j.id}
                href={
                  j.outputAssetId
                    ? resultHref(j.projectId, j.id)
                    : "/app/projects/" + j.projectId
                }
              >
                <span>
                  {j.project.name} · {findTool(j.toolId)?.name ?? j.toolId}
                </span>
                <span>
                  {stateLabel(j.state, en)} · {date(j.updatedAt)}
                </span>
              </Link>
            ))}
          </section>
          <section className="ac-card">
            <h2>{t("Fortsett arbeidet", "Continue working")}</h2>
            {space.projects.length === 0 && (
              <Link href="/app/projects">
                {t("Opprett prosjekt", "Create project")}
              </Link>
            )}
            {space.projects.map((p) => (
              <Link
                className="ac-row"
                key={p.id}
                href={"/app/projects/" + p.id}
              >
                {p.assets[0] && <PrivateImage id={p.assets[0].id} alt="" />}
                <strong>{p.name}</strong>
                <small>
                  {date(p.updatedAt)}
                  {p.assets[0]?.versions[0]
                    ? " · v" + p.assets[0].versions[0].version
                    : ""}
                </small>
              </Link>
            ))}
          </section>
        </>
      )}
      <section className="ac-card">
        <h2>{t("Mitt private bibliotek", "My private library")}</h2>
        <label>
          {t("Filtrer etter prosjekt", "Filter by project")}{" "}
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {assets.length === 0 && (
          <p>
            {query
              ? t("Ingen treff.", "No matches.")
              : t("Ingen lagrede bilder ennå.", "No saved images yet.")}
          </p>
        )}
        <div className="ac-library">
          {assets.map((a) => {
            const job = space.jobs.find((j) => j.outputAssetId === a.id);
            return (
              <figure key={a.id}>
                <PrivateImage id={a.id} alt={a.project?.name ?? ""} />
                <figcaption>
                  {a.project?.name} · {date(a.createdAt)}
                  <br />
                  {job && (
                    <Link href={resultHref(job.projectId, job.id)}>
                      {t("Sammenlign", "Compare")} ·{" "}
                    </Link>
                  )}
                  <a
                    download
                    href={
                      "/api/assets/" + encodeURIComponent(a.id) + "/download"
                    }
                  >
                    {t("Last ned", "Download")}
                  </a>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </section>
      {!profile && (
        <section className="ac-card" id="updates">
          <h2>{t("Varsler", "Updates")}</h2>
          {user.showRenderUpdates &&
            space.jobs[0] &&
            (!user.updatesReadAt ||
              space.jobs[0].updatedAt > user.updatesReadAt) && (
              <p>
                <Link href={"/app/projects/" + space.jobs[0].projectId}>
                  {space.jobs[0].project.name} ·{" "}
                  {stateLabel(space.jobs[0].state, en)}
                </Link>{" "}
                <button
                  disabled={saving}
                  onClick={() => void change({ markRead: true })}
                >
                  {t("Merk som lest", "Mark as read")}
                </button>
              </p>
            )}
          {user.showCreditUpdates && balance.test && (
            <p>
              {t("Testkvoten utløper", "Test allowance expires")}{" "}
              {date(balance.test.expires)}
            </p>
          )}
          {(!user.showRenderUpdates ||
            !space.jobs.length ||
            (user.updatesReadAt &&
              space.jobs[0].updatedAt <= user.updatesReadAt)) &&
            (!user.showCreditUpdates || !balance.test) && (
              <p>{t("Ingen nye varsler.", "No new updates.")}</p>
            )}
          <Link href={en ? "/en/contact" : "/contact"}>
            {t("Kontakt brukerstøtte", "Contact support")}
          </Link>
        </section>
      )}
    </article>
  );
}
