import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { getSessionCookie } from "better-auth/cookies";
import { Header } from "@/components/header";
import { StudioShell, Directory } from "@/components/workspace";
import { Library } from "@/components/library";
import { Editor } from "@/components/editor";
import { editorialSample } from "@/lib/visual-studies";
import { pranaSettings } from "@/server/prana";
import { studioPersistenceReady } from "@/server/studio-readiness";
import { mnmlConfig } from "@/server/mnml";
import {
  destinations,
  findStudioSample,
  studies,
} from "@/lib/workspace-catalog";
import {
  Dashboard,
  StudyDetail,
  CollaborationScreen,
  SettingsLinks,
} from "@/components/workspace-dashboard";
import { Gallery, StudyCards } from "@/components/workspace-gallery";
import {
  WorkspaceExperience,
  isExperienceRoute,
} from "@/components/workspace-experience";
import { savedLocale } from "@/lib/locale-server";
import { publicHref } from "@/lib/i18n";
import { findTool } from "@vastunord/contracts/tools";

import { authReadiness, verifiedSessionUserId } from "@/server/auth-readiness";
import { createDatabase } from "@/server/db";
import { ProjectsScreen, AccountScreen } from "@/components/project-screens";
import { readServerConfig } from "@/server/config";
import { studioPageTitle } from "@/lib/studio-metadata";
import { studioAuthQuery, studioReturn } from "@/lib/studio-return";
import { renderFunding, guestBudgetId, noncommercialSupplyReady } from "@/server/retail-render-budget";
import { activePrajnaProfile } from "@/lib/studio-render";
import type { SubmissionGate } from "@/lib/studio-render";
import {
  identityFields,
  personalAllowance,
  personalWorkspace,
} from "@/server/personal-account";
import { PersonalWorkspace } from "@/components/personal-workspace";
import { MyStudio } from "@/components/my-studio";
import { PrivateRenderGallery } from "@/components/private-render-gallery";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const path = (await params).path ?? [];
  return {
    title: studioPageTitle(path, await savedLocale(), destinations, findTool),
    ...([
      "profile",
      "dashboard",
      "settings",
      "billing",
      "credits",
      "projects",
      "files",
      "assets",
      "renders",
      "my-studio",
    ].includes(path[0])
      ? { robots: { index: false, follow: false } }
      : {}),
  };
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{
    album?: string | string[];
    sample?: string | string[];
    project?: string | string[];
    render?: string | string[];
    kind?: string | string[];
  }>;
}) {
  const path = (await params).path ?? [];
  let locale = await savedLocale();
  const pref = (await cookies()).get("vn-theme")?.value;
  let theme: "light" | "dark" | "system" =
    pref === "light" || pref === "dark" ? pref : "system";
  const authState = authReadiness();
  const authEnabled = authState.ready;
  const isDashboard = path.length === 1 && path[0] === "dashboard";
  const isProfile = path.length === 1 && path[0] === "profile";
  let personalContent;
  let profileName: string | undefined;
  let accountIdentity: { email: string; emailVerified: boolean; hasPassword: boolean } | undefined;
  const isLibrary =
    path.length === 0 ||
    (path.length === 1 && ["library", "studio", "tools"].includes(path[0]));
  let recentProjects: { id: string; name: string }[] = [];
  if (path.length === 1 && path[0] === "prana")
    redirect(publicHref("/", locale) + "?assistant=prana");
  const tool =
    path.length === 2 && path[0] === "tools" ? findTool(path[1]) : undefined;
  const sample = tool
    ? findStudioSample((await searchParams).sample) ?? editorialSample((await searchParams).sample)
    : undefined;
  const requestedAlbum = (await searchParams).album;
  const location = path.length ? "/app/" + path.join("/") : "/app";
  const requested = await searchParams;
  const resultLocation =
    location === "/app/renders" &&
    typeof requested.project === "string" &&
    typeof requested.render === "string"
      ? studioReturn(
          "/app/renders?" +
            new URLSearchParams({
              project: requested.project,
              render: requested.render,
            }),
        )
      : null;
  const returnLocation =
    resultLocation ?? (sample ? studioReturn(location + "?sample=" + sample.id) : null) ??
    (typeof requestedAlbum === "string" &&
    /^[A-Za-z0-9_-]{1,100}$/.test(requestedAlbum)
      ? location + "?album=" + requestedAlbum
      : location);
  const intent = studioAuthQuery(
    tool?.id === "room-reimagination" && !sample,
    returnLocation,
  );
  const loginIntent = intent ? "?" + intent : "";
  let signedIn = false;
  let editorUserId: string | undefined;
  let renderReady = false;
  let testerMaySubmit = false;
  let fundingSource: import("@/lib/studio-render").StudioFundingSource | undefined;
  let availableUnits: number | undefined;
  let submissionGate: SubmissionGate | undefined;
  let googleLink: "linked" | "available" | undefined;
  if (authEnabled) {
    const requestHeaders = await headers();
    let userId: string | null = null;
    if (getSessionCookie(requestHeaders)) {
      const { auth } = await import("@/server/auth");
      userId = verifiedSessionUserId(
        await auth.api.getSession({ headers: requestHeaders }),
      );
    }
    signedIn = Boolean(userId);
    editorUserId = userId ?? undefined;
    if (!userId && !sample && !tool && !isLibrary)
      redirect(publicHref("/login" + loginIntent, locale));
    if (userId) {
      const db = createDatabase();
      try {
        const preferences = await db.user.findUnique({
          where: { id: userId, deletionRequestedAt: null },
          select: {
            name: true,
            preferredLocale: true,
            preferredTheme: true,
            ...(path[0] === "settings" ? {
              email: true,
              emailVerified: true,
              accounts: { select: { providerId: true } },
            } : {}),
          },
        });
        if (!preferences) redirect(publicHref("/login" + loginIntent, locale));
        if (
          preferences?.preferredLocale === "en" ||
          preferences?.preferredLocale === "nb-NO"
        )
          locale = preferences.preferredLocale;
        if (
          preferences?.preferredTheme === "light" ||
          preferences?.preferredTheme === "dark" ||
          preferences?.preferredTheme === "system"
        )
          theme = preferences.preferredTheme;
        profileName = preferences?.name;
        if (path[0] === "settings" && preferences) {
          accountIdentity = {
            email: preferences.email,
            emailVerified: preferences.emailVerified,
            hasPassword: preferences.accounts.some((account) => account.providerId === "credential"),
          };
        }
        if (isDashboard || isProfile) {
          const details = await db
            .$transaction(
              async (tx) =>
                Promise.all([
                  tx.user.findUniqueOrThrow({
                    where: { id: userId, deletionRequestedAt: null },
                    select: identityFields,
                  }),
                  personalWorkspace(tx, userId),
                  personalAllowance(tx, userId),
                ]),
              { isolationLevel: "RepeatableRead" },
            )
            .catch(() => null);
          if (details) {
            const [user, space, balance] = details;
            if (space)
              personalContent = (
                <PersonalWorkspace
                  key={user.id}
                  user={user}
                  space={space}
                  balance={balance}
                  locale={locale}
                  profile={isProfile}
                />
              );
          } else {
            personalContent = (
              <section className="ac-card" role="alert">
                <h1>{locale === "en" ? "Your account" : "Din konto"}</h1>
                <p>
                  {locale === "en"
                    ? "Could not load your workspace."
                    : "Kunne ikke hente arbeidsområdet ditt."}
                </p>
                <a href={location}>
                  {locale === "en" ? "Try again" : "Prøv igjen"}
                </a>
              </section>
            );
          }
        }
        const showGoogleLink =
          path[0] === "settings" && authState.providers.includes("google");
        const [personal, canRender, hasAllowance, googleAccount] =
          await Promise.all([
            db.workspace.findUnique({
              where: { personalOwnerId: userId },
              select: {
                id: true,
                projects: isDashboard && {
                  where: { archivedAt: null, deletedAt: null },
                  select: { id: true, name: true },
                  orderBy: { updatedAt: "desc" },
                  take: 3,
                },
              },
            }),
            tool && readServerConfig().uploadsEnabled
              ? studioPersistenceReady(db)
              : false,
            tool && mnmlConfig() ? renderFunding(db, userId) : null,
            showGoogleLink
              ? db.account.findFirst({
                  where: { userId, providerId: "google" },
                  select: { id: true },
                })
              : null,
          ]);
        if (showGoogleLink) googleLink = googleAccount ? "linked" : "available";
        renderReady = canRender;
        testerMaySubmit = Boolean(hasAllowance);
        fundingSource = hasAllowance?.source;
        if (tool && process.env.MNML_NONCOMMERCIAL_BUDGET_ID && !hasAllowance) {
          submissionGate = canRender && mnmlConfig() ? "shared-capacity" : "service";
        } else if (tool && fundingSource !== "noncommercial") {
          const balance = await personalAllowance(db, userId).catch(() => null);
          if (hasAllowance) {
            availableUnits = fundingSource === "retail" ? balance?.paid.available : balance?.test?.available;
          } else if (!canRender || !mnmlConfig() || process.env.MNML_SUBMISSION_ENABLED !== "true" || !balance || balance.paid.available > 0 || (balance.test?.available ?? 0) > 0) {
            submissionGate = "service";
          } else if (balance.paid.held || balance.test?.held) {
            submissionGate = "held";
          } else if (balance.test && balance.test.expires <= new Date()) {
            submissionGate = "expired";
          } else {
            submissionGate = "empty";
          }
        }
        if (!personal && !sample && !tool && !isLibrary)
          redirect(publicHref("/onboarding" + loginIntent, locale));
        if (isDashboard && personal) recentProjects = personal.projects;
      } finally {
        await db.$disconnect();
      }
    }
  }
  let content;
  const en = locale === "en";
  if (path[0] === "tools" && path.length === 2) {
    if (!tool) notFound();
    const guestMode=!signedIn && authEnabled && Boolean(activePrajnaProfile(tool.id,"fast","design"));
    let guestReady=false;
    if(guestMode && guestBudgetId(process.env)){
      const db=createDatabase();
      try {
        const [guestSchema]=await db.$queryRaw<{ready:boolean}[]>`SELECT coalesce(has_table_privilege(current_user,
          to_regclass('public."GuestStudioSession"'),'INSERT'),false) AND coalesce(has_column_privilege(current_user,
          to_regclass('public."GuestStudioAttempt"'),'jobId','INSERT'),false) AS ready`;
        guestReady=guestSchema?.ready && await noncommercialSupplyReady(db,process.env);
      } catch { guestReady=false; } finally { await db.$disconnect(); }
    }
    content = (
      <Editor
        key={tool.id + (sample?.id ?? "")}
        tool={tool}
        userId={editorUserId}
        locale={locale}
        sample={sample}
        guest={guestMode}
        uploadsEnabled={guestMode || signedIn && readServerConfig().uploadsEnabled}
        renderEnabled={guestMode || signedIn && renderReady}
        submissionEnabled={guestReady || renderReady && testerMaySubmit}
        fundingSource={guestReady?"noncommercial":fundingSource}
        availableUnits={availableUnits}
        submissionGate={guestMode ? (guestReady?undefined:"shared-capacity"):submissionGate}
        loginUrl={!signedIn && authEnabled ? publicHref("/login" + loginIntent, locale) : undefined}
        improveEnabled={Boolean(pranaSettings(process.env))}
      />
    );
  } else if (personalContent) content = personalContent;
  else if (path.length === 1 && path[0] === "my-studio") {
    if (!editorUserId) redirect(publicHref("/login?returnTo=%2Fapp%2Fmy-studio", locale));
    const projectFilter = typeof requested.project === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(requested.project) ? requested.project : "";
    content = <MyStudio key={editorUserId + projectFilter} accountId={editorUserId} locale={locale} initialProject={projectFilter} initialKind={requested.kind === "result" ? "result" : requested.kind === "upload" ? "upload" : "all"} />;
  }
  else if (isProfile)
    redirect(publicHref("/login?returnTo=%2Fapp%2Fprofile", locale));
  else if (isDashboard)
    content = (
      <Dashboard
        locale={locale}
        authenticated={authEnabled}
        recentProjects={recentProjects}
      />
    );
  else if (isLibrary) content = <Library locale={locale} />;
  else if (path[0] === "projects" && path.length <= 2)
    content = (
      <>
        <ProjectsScreen
          locale={locale}
          projectId={path[1]}
          enabled={authEnabled}
        />
        {!authEnabled && path.length === 1 && (
          <>
            <h2 className="vn-section-heading">
              {en ? "Example projects" : "Eksempelprosjekter"}
            </h2>
            <StudyCards locale={locale} />
          </>
        )}
      </>
    );
  else if (path[0] === "studies" && path.length === 2) {
    const study = studies.find((s) => s.id === path[1]);
    if (!study) notFound();
    content = <StudyDetail locale={locale} study={study} />;
  } else if (
    path.length === 1 &&
    ["renders", "gallery", "files", "assets"].includes(path[0])
  ) {
    const album = studies.find((s) => s.id === requestedAlbum)?.id;
    if (resultLocation && signedIn) content = <PrivateRenderGallery locale={locale} />;
    else if (signedIn && location === "/app/renders" && !album) redirect("/app/my-studio?kind=result");
    else content = (
      <Gallery
        key={path[0] + (album || "")}
        locale={locale}
        initialAlbum={album}
        assets={["files", "assets"].includes(path[0])}
        privateFilesEnabled={authEnabled && readServerConfig().uploadsEnabled}
      />
    );
  } else if (path.length === 1 && path[0] === "albums")
    content = (
      <>
        <header className="vn-pagehead">
          <p className="eyebrow">
            {en ? "Studio collection" : "Samling i Studio"}
          </p>
          <h1>Album{en ? "s" : ""}</h1>
          <p>
            {en
              ? "Browse reference images by example project."
              : "Se referansebildene sortert etter eksempelprosjekt."}
          </p>
        </header>
        <StudyCards locale={locale} album />
      </>
    );
  else if (path.length === 1 && ["shared", "team"].includes(path[0]))
    content = <CollaborationScreen locale={locale} team={path[0] === "team"} />;
  else if (path.length === 1 && path[0] === "search")
    content = (
      <>
        <header className="vn-pagehead">
          <h1>{en ? "Search Studio" : "Søk i Studio"}</h1>
        </header>
        <Directory locale={locale} personal={signedIn} />
      </>
    );
  else if (
    path.length === 1 &&
    ["experience", "explore", "wallet"].includes(path[0])
  )
    redirect(
      "/app/" +
        {
          experience: "home-experience",
          explore: "knowledge",
          wallet: "credits",
        }[path[0]],
    );
  else if (path.length === 1 && isExperienceRoute(path[0]))
    content = <WorkspaceExperience section={path[0]} locale={locale} />;
  else if (path[0] === "settings" && path[1] === "billing" && path.length === 2)
    redirect("/app/billing");
  else if (
    path[0] === "settings" &&
    (path.length === 1 ||
      (path.length === 2 &&
        ["profile", "security", "notifications", "exports"].includes(path[1])))
  )
    content = (
      <>
        <AccountScreen
          locale={locale}
          enabled={authEnabled}
          googleLink={googleLink}
          initialName={profileName}
          initialEmail={accountIdentity?.email}
          emailVerified={accountIdentity?.emailVerified}
          hasPassword={accountIdentity?.hasPassword}
        />
        <SettingsLinks locale={locale} />
        {path[1] === "notifications" || path[1] === "exports" ? (
          <p>
            {en
              ? "Dashboard notifications can be changed in your profile. Image downloads preserve the original format and resolution."
              : "Varsler i oversikten kan endres i profilen. Nedlastede bilder beholder opprinnelig format og oppløsning."}{" "}
            <Link href="/app/profile">{en ? "My profile" : "Min profil"}</Link>
          </p>
        ) : null}
      </>
    );
  else if (path.length === 2 && path[0] === "editor") {
    const tool = findTool(path[1]);
    if (!tool) notFound();
    redirect(tool.route);
  } else notFound();
  return (
    <>
      <Header
        locale={locale}
        theme={theme}
        workspace
        authReady={authEnabled}
        signedIn={signedIn}
      />
      <StudioShell userId={editorUserId} locale={locale}>
        {content}
      </StudioShell>
    </>
  );
}
