"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { findTool } from "@vastunord/contracts/tools";
import type { Locale } from "@/lib/i18n";
import type {
  identityFields,
  personalAllowance,
  personalWorkspace,
} from "@/server/personal-account";
import type { Prisma } from "@/generated/prisma/client";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_IMAGE_MIB } from "@/lib/image-upload-policy";
import type { AccountChanges } from "@/lib/account-preferences";

type Identity = Prisma.UserGetPayload<{ select: typeof identityFields }>;
type Space = NonNullable<Awaited<ReturnType<typeof personalWorkspace>>>;
type Balance = Awaited<ReturnType<typeof personalAllowance>>;
type ProfileSection = "details" | "preferences";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
}

function ProfileImageChoice({
  field,
  user,
  assets,
  en,
  date,
}: {
  field: "profilePhotoId" | "profileCoverId";
  user: Identity;
  assets: Space["assets"];
  en: boolean;
  date: (value: Date) => string;
}) {
  const [selected, setSelected] = useState(user[field] ?? "");
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [fileError, setFileError] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const currentImage = user[field];
  const photo = field === "profilePhotoId";
  const available = assets.filter((asset) =>
    ["image/jpeg", "image/png", "image/webp"].includes(asset.mimeType),
  );
  return (
    <div className="ac-image-choice">
      <div
        className={
          photo
            ? "ac-image-preview ac-image-preview-avatar"
            : "ac-image-preview"
        }
        aria-hidden="true"
      >
        {preview ? (
          <Image unoptimized src={preview} width={240} height={160} alt="" />
        ) : selected ? (
          <PrivateImage id={selected} alt="" />
        ) : photo ? (
          initials(user.name)
        ) : (
          <span>VN</span>
        )}
      </div>
      <label>
        {photo
          ? en
            ? "Profile photo"
            : "Profilbilde"
          : en
            ? "Cover image"
            : "Forsidebilde"}
        <select
          name={field}
          value={selected}
          onChange={(event) => { setSelected(event.target.value); setPreview(""); setFileError(""); if (fileInput.current) fileInput.current.value = ""; }}
        >
          <option value="">
            {photo
              ? en
                ? "Use initials"
                : "Bruk initialer"
              : en
                ? "Use Studio cover"
                : "Bruk Studio-forside"}
          </option>
          {currentImage && !available.some((asset) => asset.id === currentImage) && (
            <option value={currentImage}>
              {en ? "Current private image" : "Gjeldende privat bilde"}
            </option>
          )}
          {available.map((asset, index) => (
            <option key={asset.id} value={asset.id}>
              {asset.project?.name} · {date(asset.createdAt)} ·{" "}
              {en ? "Image" : "Bilde"} {index + 1}
            </option>
          ))}
        </select>
        <small>
          {en
            ? "Choose an image saved in your private workspace."
            : "Velg et bilde lagret i ditt private arbeidsområde."}
        </small>
      </label>
      <label>{photo ? (en ? "Upload profile photo" : "Last opp profilbilde") : (en ? "Upload cover image" : "Last opp forsidebilde")}
        <input ref={fileInput} name={field + "File"} type="file" accept={IMAGE_TYPES.join(",")} onChange={event => {
          const file = event.currentTarget.files?.[0];
          setFileError(""); setPreview("");
          if (!file) return;
          if (!IMAGE_TYPES.some(type => type === file.type) || !file.size || file.size > MAX_IMAGE_BYTES) {
            setFileError(en ? "Choose a JPEG, PNG or WebP under the size limit." : "Velg JPEG, PNG eller WebP innenfor størrelsesgrensen.");
            event.currentTarget.value = "";
            return;
          }
          setPreview(URL.createObjectURL(file));
        }} />
        <small>JPEG · PNG · WebP · {MAX_IMAGE_MIB} MiB</small>
      </label>
      {(selected || preview) && <button type="button" onClick={() => { setSelected(""); setPreview(""); setFileError(""); if (fileInput.current) fileInput.current.value = ""; }}>
        {en ? "Remove image" : "Fjern bildet"}
      </button>}
      {fileError && <p role="alert">{fileError}</p>}
    </div>
  );
}

function ProfileDetailsEditor({
  user,
  space,
  en,
  date,
  saving,
  onSave,
  onCancel,
}: {
  user: Identity;
  space: Space;
  en: boolean;
  date: (value: Date) => string;
  saving: boolean;
  onSave: (values: AccountChanges, section: ProfileSection) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [bio, setBio] = useState(user.bio ?? "");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  const staged = useRef(new Set<string>());
  const uploadLock = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  async function discardUnused() {
    // The server rechecks current attachments under lock, including after an uncertain save.
    const batch = Array.from(staged.current);
    for (const id of batch) {
      try {
        const response = await fetch("/api/account/profile-image?id=" + encodeURIComponent(id), {method: "DELETE", keepalive: true});
        if (response.ok) staged.current.delete(id);
      } catch { /* Unconfirmed removals remain retryable. */ }
    }
    return staged.current.size === 0;
  }
  async function cancel() {
    setUploading(true);
    if (await discardUnused()) onCancel();
    else setUploadError(en ? "Could not discard the unused upload. Check your connection and try again." : "Kunne ikke fjerne den ubrukte opplastingen. Kontroller tilkoblingen og prøv igjen.");
    setUploading(false);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploadLock.current || saving) return;
    const data = new FormData(event.currentTarget);
    uploadLock.current = true;
    setUploading(true);
    setUploadError("");
    try {
      if (!(await discardUnused())) throw Error();
      for (const field of ["profilePhotoId", "profileCoverId"]) {
        const file = data.get(field + "File");
        if (!(file instanceof File) || !file.size) continue;
        const response = await fetch("/api/account/profile-image", { method: "POST", headers: { "Content-Type": file.type }, body: file });
        if (!response.ok) throw Error();
        const result = await response.json();
        if (typeof result.assetId !== "string" || !result.assetId) throw Error();
        staged.current.add(result.assetId);
        data.set(field, result.assetId);
      }
      const saved = await onSave(
        {
          name: String(data.get("name") ?? ""),
          bio,
          profilePhotoId: String(data.get("profilePhotoId") ?? ""),
          profileCoverId: String(data.get("profileCoverId") ?? ""),
        },
        "details",
      );
      if (saved) staged.current.clear();
      else await discardUnused();
    } catch {
      await discardUnused();
      setUploadError(en ? "Could not save the private image. Check the image and try again." : "Kunne ikke lagre det private bildet. Kontroller bildet og prøv igjen.");
    } finally { uploadLock.current = false; setUploading(false); }
  }
  return (
    <form
      className="auth-form ac-profile-form"
      onSubmit={submit}
      aria-label={
        en ? "Edit personal information" : "Rediger personopplysninger"
      }
    >
      <fieldset disabled={saving || uploading}>
        <label>
          {en ? "Name" : "Navn"}
          <input
            ref={input}
            name="name"
            defaultValue={user.name}
            autoComplete="name"
            minLength={2}
            maxLength={100}
            required
          />
        </label>
        <label>
          {en ? "About me" : "Om meg"}
          <textarea
            name="bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            maxLength={280}
            rows={3}
            aria-describedby="ac-bio-help"
          />
        </label>
        <div id="ac-bio-help" className="ac-field-help">
          <span>
            {en
              ? "An optional introduction for your private workspace."
              : "En valgfri introduksjon til ditt private arbeidsområde."}
          </span>
          <span>{bio.length}/280</span>
        </div>
        <div className="ac-image-fields">
          {(["profilePhotoId", "profileCoverId"] as const).map((field) => (
            <ProfileImageChoice
              key={field}
              field={field}
              user={user}
              assets={space.assets}
              en={en}
              date={date}
            />
          ))}
        </div>
        {uploadError && <p role="alert">{uploadError}</p>}
        <div className="ac-form-actions">
          <button className="button ac-primary" type="submit">
            {saving
              ? en
                ? "Saving…"
                : "Lagrer…"
              : en
                ? "Save profile"
                : "Lagre profil"}
          </button>
          <button type="button" onClick={cancel}>
            {en ? "Cancel" : "Avbryt"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

function PreferencesEditor({
  user,
  locale,
  en,
  saving,
  onSave,
  onCancel,
}: {
  user: Identity;
  locale: Locale;
  en: boolean;
  saving: boolean;
  onSave: (values: AccountChanges, section: ProfileSection) => Promise<boolean>;
  onCancel: () => void;
}) {
  const input = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void onSave(
      {
        preferredLocale: data.get(
          "locale",
        ) as AccountChanges["preferredLocale"],
        preferredTheme: data.get("theme") as AccountChanges["preferredTheme"],
        showRenderUpdates: data.has("renders"),
        showCreditUpdates: data.has("credits"),
      },
      "preferences",
    );
  }
  return (
    <form
      className="auth-form ac-profile-form"
      onSubmit={submit}
      aria-label={en ? "Edit preferences" : "Rediger innstillinger"}
    >
      <fieldset disabled={saving}>
        <div className="ac-form-grid">
          <label>
            {en ? "Language" : "Språk"}
            <select
              ref={input}
              name="locale"
              defaultValue={user.preferredLocale ?? locale}
            >
              <option value="nb-NO">Norsk bokmål</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>
            {en ? "Appearance" : "Utseende"}
            <select name="theme" defaultValue={user.preferredTheme ?? "system"}>
              <option value="system">
                {en ? "Follow device" : "Følg enheten"}
              </option>
              <option value="light">{en ? "Light" : "Lyst"}</option>
              <option value="dark">{en ? "Dark" : "Mørkt"}</option>
            </select>
          </label>
        </div>
        <p className="ac-help">
          {en
            ? "Choose which updates appear on your dashboard."
            : "Velg hvilke oppdateringer som vises i oversikten din."}
        </p>
        <label className="ac-check">
          <input
            type="checkbox"
            name="renders"
            defaultChecked={user.showRenderUpdates}
          />
          <span>
            {en ? "Render updates" : "Jobboppdateringer"}
            <small>
              {en
                ? "See changes to your image jobs."
                : "Se endringer i bildejobbene dine."}
            </small>
          </span>
        </label>
        <label className="ac-check">
          <input
            type="checkbox"
            name="credits"
            defaultChecked={user.showCreditUpdates}
          />
          <span>
            {en ? "Allowance notices" : "Kvotevarsler"}
            <small>
              {en
                ? "See notices about your available allowance."
                : "Se varsler om tilgjengelig kvote."}
            </small>
          </span>
        </label>
        <div className="ac-form-actions">
          <button className="button ac-primary" type="submit">
            {saving
              ? en
                ? "Saving…"
                : "Lagrer…"
              : en
                ? "Save preferences"
                : "Lagre innstillinger"}
          </button>
          <button type="button" onClick={onCancel}>
            {en ? "Cancel" : "Avbryt"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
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
  const [edit, setEdit] = useState<ProfileSection | null>(null),
    [saving, setSaving] = useState(false),
    [notice, setNotice] = useState<{
      text: string;
      error?: boolean;
      section?: ProfileSection;
    } | null>(null),
    [query, setQuery] = useState("");
  const detailsButton = useRef<HTMLButtonElement>(null);
  const preferencesButton = useRef<HTMLButtonElement>(null);
  const previousEdit = useRef<ProfileSection | null>(null);
  useEffect(() => {
    if (!edit && previousEdit.current) {
      (previousEdit.current === "details"
        ? detailsButton
        : preferencesButton
      ).current?.focus();
    }
    previousEdit.current = edit;
  }, [edit]);
  const date = (value: Date) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: "Europe/Oslo",
    }).format(new Date(value));
  function editSection(section: ProfileSection) {
    setNotice(null);
    setEdit(section);
  }
  function closeEditor(section: ProfileSection) {
    if (edit !== section) return;
    setEdit(null);
    setNotice(null);
  }
  async function change(
    values: AccountChanges | { markRead: true },
    section?: ProfileSection,
  ) {
    if (saving) return false;
    setSaving(true);
    setNotice(null);
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) throw Error();
      if ("preferredTheme" in values && values.preferredTheme)
        document.documentElement.dataset.theme = values.preferredTheme;
      setEdit(null);
      setNotice({
        text: t("Endringene er lagret.", "Changes saved."),
        section,
      });
      router.refresh();
      return true;
    } catch {
      setNotice({
        text: t(
          "Kunne ikke lagre. Endringene dine er beholdt her. Prøv igjen.",
          "Could not save. Your changes are still here. Please try again.",
        ),
        error: true,
        section,
      });
      return false;
    } finally {
      setSaving(false);
    }
  }
  const matches = (s: string) =>
    s.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  const assets = space.assets.filter((a) => matches(a.project?.name ?? ""));
  const agreement = user.billingAgreements[0],
    period = agreement?.charges[0];
  const googleConnected = user.accounts.some(
    (account) => account.providerId === "google",
  );
  const passwordConnected = user.accounts.some(
    (account) => account.providerId === "credential",
  );
  const feedback = (section?: ProfileSection) =>
    notice && notice.section === section ? (
      <p
        className={"ac-feedback" + (notice.error ? " ac-feedback-error" : "")}
        role={notice.error ? "alert" : "status"}
      >
        {notice.text}
      </p>
    ) : null;
  const paid = Boolean(
    period &&
    period.state === "PAID" &&
    period.capturedAmount === period.amount &&
    period.refundedAmount === 0 &&
    period.periodStart <= new Date() &&
    period.periodEnd > new Date(),
  );
  return (
    <article
      className={"ac-workspace" + (profile ? " ac-profile" : " ac-dashboard")}
    >
      <header className={"ac-cover" + (profile ? " ac-profile-cover" : "")}>
        {profile && (
          <div className="ac-cover-visual">
            {user.profileCoverId && (
              <PrivateImage
                id={user.profileCoverId}
                alt={t("Mitt forsidebilde", "My cover image")}
              />
            )}
            <span className="ac-cover-label">
              {t("Ditt private Studio", "Your private Studio")}
            </span>
          </div>
        )}
        <div className="ac-identity-row">
          <div className="ac-initials" aria-hidden="true">
            {user.profilePhotoId ? (
              <PrivateImage id={user.profilePhotoId} alt="" />
            ) : (
              initials(user.name)
            )}
          </div>
          <div className="ac-identity">
            <p className="eyebrow">
              {profile
                ? t("Min profil", "My profile")
                : t("Mitt arbeidsområde", "My workspace")}
            </p>
            <h1>{user.name}</h1>
            <p className="ac-identity-meta">
              {space.name} <span aria-hidden="true">·</span>{" "}
              {t("Medlem siden", "Member since")} {date(user.createdAt)}
            </p>
            {!profile && (
              <p className="ac-identity-email">
                {user.email}{" "}
                <span className="ac-status">
                  {user.emailVerified
                    ? t("Bekreftet", "Verified")
                    : t("Ubekreftet", "Unverified")}
                </span>
              </p>
            )}
          </div>
          <div className="ac-header-actions">
            {profile ? (
              <button
                className="button ac-primary"
                type="button"
                onClick={() => editSection("details")}
                aria-expanded={edit === "details"}
                aria-controls="personal-information"
                disabled={saving || edit !== null}
              >
                {t("Rediger profil", "Edit profile")}
              </button>
            ) : (
              <>
                <Link className="button ac-primary" href="/app/">
                  {t("Prøv Studio gratis", "Try Studio for free")}{" "}
                  <span aria-hidden="true">↗</span>
                </Link>
                <Link href="/app/profile">
                  {t("Se profil", "View profile")}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <nav
        className="ac-links ac-section-nav"
        aria-label={t("Min konto", "My account")}
      >
        {[
          ["/app/dashboard", t("Oversikt", "Overview")],
          ["/app/profile", t("Min profil", "My profile")],
          ["/app/credits", t("Kreditter", "Wallet")],
          ["/app/billing", t("Fakturering", "Billing")],
          ["/app/settings", t("Sikkerhet", "Security")],
        ].map(([url, title]) => (
          <Link
            key={url}
            href={url}
            aria-current={
              url === (profile ? "/app/profile" : "/app/dashboard")
                ? "page"
                : undefined
            }
          >
            {title}
          </Link>
        ))}
      </nav>
      {profile && (
        <div className="ac-profile-layout">
          <div className="ac-profile-main">
            <section
              className="ac-card"
              id="personal-information"
              aria-labelledby="personal-information-title"
            >
              <div className="ac-section-heading">
                <div>
                  <p className="eyebrow">{t("Profil", "Profile")}</p>
                  <h2 id="personal-information-title">
                    {t("Personopplysninger", "Personal information")}
                  </h2>
                </div>
                <button
                  ref={detailsButton}
                  type="button"
                  onClick={() => editSection("details")}
                  disabled={saving || edit !== null}
                  aria-expanded={edit === "details"}
                >
                  {t("Rediger opplysninger", "Edit details")}
                </button>
              </div>
              {edit === "details" ? (
                <ProfileDetailsEditor
                  user={user}
                  space={space}
                  en={en}
                  date={date}
                  saving={saving}
                  onSave={change}
                  onCancel={() => closeEditor("details")}
                />
              ) : (
                <dl className="ac-details">
                  <div>
                    <dt>{t("Navn", "Name")}</dt>
                    <dd>{user.name}</dd>
                  </div>
                  <div>
                    <dt>{t("E-post", "Email")}</dt>
                    <dd>
                      <span>{user.email}</span>
                      <span className="ac-status">
                        {user.emailVerified
                          ? t("Bekreftet", "Verified")
                          : t("Ubekreftet", "Unverified")}
                      </span>
                    </dd>
                  </div>
                  <div className="ac-details-wide">
                    <dt>{t("Om meg", "About me")}</dt>
                    <dd>
                      {user.bio || (
                        <span className="ac-muted">
                          {t(
                            "Legg til en kort introduksjon når du ønsker.",
                            "Add a short introduction whenever you like.",
                          )}
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>
              )}
              {feedback("details")}
              <p className="ac-privacy-note">
                {t(
                  "Profilen, prosjektene og bildene dine er private.",
                  "Your profile, projects and images are private.",
                )}
              </p>
            </section>
            <section
              className="ac-card"
              id="profile-preferences"
              aria-labelledby="profile-preferences-title"
            >
              <div className="ac-section-heading">
                <div>
                  <p className="eyebrow">Studio</p>
                  <h2 id="profile-preferences-title">
                    {t("Dine innstillinger", "Your preferences")}
                  </h2>
                </div>
                <button
                  ref={preferencesButton}
                  type="button"
                  onClick={() => editSection("preferences")}
                  disabled={saving || edit !== null}
                  aria-expanded={edit === "preferences"}
                >
                  {t("Rediger innstillinger", "Edit preferences")}
                </button>
              </div>
              {edit === "preferences" ? (
                <PreferencesEditor
                  user={user}
                  locale={locale}
                  en={en}
                  saving={saving}
                  onSave={change}
                  onCancel={() => closeEditor("preferences")}
                />
              ) : (
                <>
                  <dl className="ac-details">
                    <div>
                      <dt>{t("Språk", "Language")}</dt>
                      <dd>
                        {(user.preferredLocale ?? locale) === "en"
                          ? "English"
                          : "Norsk bokmål"}
                      </dd>
                    </div>
                    <div>
                      <dt>{t("Utseende", "Appearance")}</dt>
                      <dd>
                        {user.preferredTheme === "light"
                          ? t("Lyst", "Light")
                          : user.preferredTheme === "dark"
                            ? t("Mørkt", "Dark")
                            : t("Følg enheten", "Follow device")}
                      </dd>
                    </div>
                  </dl>
                  <div className="ac-preference-row">
                    <span>
                      {t(
                        "Jobboppdateringer i oversikten",
                        "Render updates on dashboard",
                      )}
                    </span>
                    <span className="ac-status">
                      {user.showRenderUpdates ? t("På", "On") : t("Av", "Off")}
                    </span>
                  </div>
                  <div className="ac-preference-row">
                    <span>
                      {t(
                        "Kvotevarsler i oversikten",
                        "Allowance notices on dashboard",
                      )}
                    </span>
                    <span className="ac-status">
                      {user.showCreditUpdates ? t("På", "On") : t("Av", "Off")}
                    </span>
                  </div>
                </>
              )}
              {feedback("preferences")}
            </section>
          </div>
          <aside
            className="ac-profile-aside"
            aria-label={t("Konto og arbeidsområde", "Account and workspace")}
          >
            <section
              className="ac-card"
              aria-labelledby="profile-security-title"
            >
              <p className="eyebrow">{t("Kontotilgang", "Account access")}</p>
              <h2 id="profile-security-title">
                {t("Innlogging og sikkerhet", "Sign-in and security")}
              </h2>
              <dl className="ac-access-methods">
                <div>
                  <dt>Google</dt>
                  <dd>
                    {googleConnected
                      ? t("Tilkoblet", "Connected")
                      : t("Ikke tilkoblet", "Not connected")}
                  </dd>
                </div>
                <div>
                  <dt>{t("E-post og passord", "Email and password")}</dt>
                  <dd>
                    {passwordConnected
                      ? t("Aktivert", "Enabled")
                      : t("Ikke aktivert", "Not enabled")}
                  </dd>
                </div>
              </dl>
              <Link className="ac-text-link" href="/app/settings">
                {t("Administrer sikkerhet", "Manage security")}{" "}
                <span aria-hidden="true">↗</span>
              </Link>
              <p className="ac-help">
                {t(
                  "Administrer innlogging, aktive økter og kontodata.",
                  "Manage sign-in, sessions and account data.",
                )}
              </p>
            </section>
            <section
              className="ac-card"
              aria-labelledby="profile-workspace-title"
            >
              <p className="eyebrow">{t("Ditt arbeid", "Your work")}</p>
              <h2 id="profile-workspace-title">{space.name}</h2>
              <div className="ac-resource-links">
                <Link href="/app/dashboard">
                  {t("Åpne oversikten", "Open dashboard")}{" "}
                  <span aria-hidden="true">↗</span>
                </Link>
                <Link href="/app/projects">
                  {t("Dine prosjekter", "Your projects")}{" "}
                  <span aria-hidden="true">↗</span>
                </Link>
                <Link href="/app/my-studio">
                  {t("Mitt Studio", "My Studio")}{" "}
                  <span aria-hidden="true">↗</span>
                </Link>
              </div>
              {space.projects.length > 0 && (
                <div className="ac-recent-projects">
                  <h3>{t("Siste prosjekter", "Recent projects")}</h3>
                  {space.projects.slice(0, 3).map((project) => (
                    <Link
                      className="ac-project-link"
                      key={project.id}
                      href={"/app/projects/" + encodeURIComponent(project.id)}
                    >
                      {project.assets[0] && (
                        <PrivateImage id={project.assets[0].id} alt="" />
                      )}
                      <span>
                        <strong>{project.name}</strong>
                        <small>{date(project.updatedAt)}</small>
                      </span>
                      <span aria-hidden="true">↗</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
            <section
              className="ac-card ac-help-card"
              aria-labelledby="profile-help-title"
            >
              <h2 id="profile-help-title">
                {t("Hjelp til neste steg", "Help with your next step")}
              </h2>
              <p>
                {t(
                  "Finn designråd eller få hjelp med kontoen din.",
                  "Find design guidance or get help with your account.",
                )}
              </p>
              <div className="ac-resource-links">
                <Link href="/app/knowledge">
                  {t("Kunnskapsbase", "Knowledge hub")}{" "}
                  <span aria-hidden="true">↗</span>
                </Link>
                <Link href={en ? "/en/contact" : "/contact"}>
                  {t("Kontakt brukerstøtte", "Contact support")}{" "}
                  <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </section>
          </aside>
        </div>
      )}
      {feedback()}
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
          <section className="ac-card" id="current-renders">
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
      <section
        className="ac-card ac-library-section"
        id="private-library"
        aria-labelledby="private-library-title"
      >
        <div className="ac-section-heading">
          <div>
            <p className="eyebrow">{t("Lagret arbeid", "Saved work")}</p>
            <h2 id="private-library-title">
              {t("Mitt private bibliotek", "My private library")}
            </h2>
            <p className="ac-help">
              {t(
                "Bilder og resultater fra dine egne prosjekter.",
                "Images and results from your own projects.",
              )}
            </p>
          </div>
          <Link className="ac-text-link" href="/app/my-studio">
            {t("Alle bilder i Mitt Studio", "All images in My Studio")}{" "}
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <label className="ac-library-filter">
          {t("Filtrer de siste bildene etter prosjekt", "Filter recent images by project")}{" "}
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Søk i lagrede bilder…", "Search saved images…")}
          />
        </label>
        {assets.length === 0 && (
          <div className="ac-library-empty">
            <p>
              {query
                ? t("Ingen treff.", "No matches.")
                : t("Ingen lagrede bilder ennå.", "No saved images yet.")}
            </p>
            {query ? (
              <button type="button" onClick={() => setQuery("")}>
                {t("Tøm filteret", "Clear filter")}
              </button>
            ) : (
              <Link className="ac-text-link" href="/app/">
                {t("Start i Studio", "Start in Studio")}{" "}
                <span aria-hidden="true">↗</span>
              </Link>
            )}
          </div>
        )}
        <div className="ac-library">
          {assets.map((a) => {
            const job = space.jobs.find((j) => j.outputAssetId === a.id);
            return (
              <figure key={a.id}>
                {a.mimeType.startsWith("image/") ? (
                  <PrivateImage id={a.id} alt={a.project?.name ?? ""} />
                ) : (
                  <div className="ac-file-placeholder">
                    {a.mimeType.startsWith("video/")
                      ? t("Video", "Video")
                      : t("Fil", "File")}
                  </div>
                )}
                <figcaption>
                  {a.projectId ? (
                    <Link
                      className="ac-library-project"
                      href={"/app/projects/" + encodeURIComponent(a.projectId)}
                    >
                      {a.project?.name ?? t("Lagret bilde", "Saved image")}
                    </Link>
                  ) : (
                    <strong>{t("Lagret bilde", "Saved image")}</strong>
                  )}
                  <small>{date(a.createdAt)}</small>
                  <div className="ac-library-actions">
                    {job && (
                      <Link href={resultHref(job.projectId, job.id)}>
                        {t("Sammenlign", "Compare")}
                      </Link>
                    )}
                    <a
                      href={
                        "/api/assets/" + encodeURIComponent(a.id) + "/download?attachment=1"
                      }
                    >
                      {t("Last ned", "Download")}
                    </a>
                  </div>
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
