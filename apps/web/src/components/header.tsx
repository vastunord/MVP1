"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  messages,
  publicHref,
  switchLocalePath,
  type Locale,
} from "@/lib/i18n";
import { transitionToPage } from "./page-arrival";
import { publicInformationPath } from "@/lib/homepage-surface";
import { PranaMark } from "./prana-mark";
import "./header-v7.css";

export type Theme = "light" | "dark" | "system";
type HeaderLink = { href: string; label: string };



function saveLocale(locale: Locale) {
  document.cookie = `vn-locale=${locale};path=/;max-age=31536000;samesite=lax`;
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.themeChanging = "";
  root.dataset.theme = theme;
  window.setTimeout(() => { delete root.dataset.themeChanging; }, 360);
  document.cookie = `vn-theme=${theme};path=/;max-age=31536000;samesite=lax`;
}

function Preferences({ locale, theme, signedIn, showTheme }: { locale: Locale; theme: Theme; signedIn: boolean; showTheme: boolean }) {
  const t = messages(locale);
  const path = usePathname();
  const router = useRouter();
  const [selection, setSelection] = useState(theme);
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState(false);
  async function persist(data:Record<string,string>){
    if(!signedIn)return true;
    setSaving(true);
    try{
      const r=await fetch("/api/account",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
      if(!r.ok)throw Error();setSaveError(false);return true;
    }catch{setSaveError(true);return false;}finally{setSaving(false);}
  }
  async function chooseLocale(next: Locale) {
    if (locale === next) return;
    if(!await persist({preferredLocale:next}))return;
    saveLocale(next);
    const target = switchLocalePath(path, next);
    if (target === path) router.refresh();
    else
      transitionToPage(() => router.push(target + window.location.search + window.location.hash, {scroll:false}));
  }
  async function chooseTheme(next: Theme) {
    if(!await persist({preferredTheme:next}))return;
    setSelection(next);
    applyTheme(next);
  }
  return (
    <div className="vg-preferences">
      {saveError&&<small role="alert">{locale==="en"?"Could not save preference.":"Kunne ikke lagre innstillingen."}</small>}
      <div
        className="vg-segment"
        role="group"
        aria-label={t.language}
        id="language"
        tabIndex={-1}
      >
        {(["nb-NO", "en"] as const).map((language) => (
          <Fragment key={language}>{language === "en" && <span aria-hidden="true">/</span>}<button
            type="button"
            lang={language}
            aria-label={
              language === "en" ? "EN – English" : "NO – Norsk bokmål"
            }
            disabled={saving}
            aria-pressed={locale === language}
            onClick={() => chooseLocale(language)}
          >
            {language === "en" ? "EN" : "NO"}
          </button></Fragment>
        ))}
      </div>
      {showTheme && <div
        className="vg-segment"
        role="group"
        aria-label={t.theme}
        id="theme"
        tabIndex={-1}
      >
        <button type="button" disabled={saving}
          aria-label={locale === "en" ? "Toggle light and dark theme" : "Bytt mellom lyst og mørkt tema"}
          onClick={() => void chooseTheme((selection === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches : selection === "dark") ? "light" : "dark")}>
          <svg className="theme-moon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20.4 13.1A8.4 8.4 0 0 1 10.9 3.6a8.6 8.6 0 1 0 9.5 9.5Z"/></svg>
          <svg className="theme-sun" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
        </button>
      </div>}
    </div>
  );
}

export function Header({
  locale,
  theme,
  workspace = false,
  home = false,
  signedIn = false,
  renderOnly = false,
}: {
  locale: Locale;
  theme: Theme;
  workspace?: boolean;
  home?: boolean;
  authReady?: boolean;
  signedIn?: boolean;
  renderOnly?: boolean;
}) {
  const t = messages(locale);
  const en = locale === "en";
  const path = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    document.documentElement.lang = locale;
    if (!workspace) saveLocale(locale);
  }, [locale, workspace]);
  useEffect(() => {
    if (!menuOpen) return;
    const dismissOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !header.current?.contains(event.target)
      )
        setMenuOpen(false);
    };
    const closeAtDesktop = window.matchMedia("(min-width: 75rem)");
    const onResize = () => {
      if (closeAtDesktop.matches) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", dismissOutside);
    closeAtDesktop.addEventListener("change", onResize);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      closeAtDesktop.removeEventListener("change", onResize);
    };
  }, [menuOpen]);

  const marketingLinks: HeaderLink[] = [
    { href: publicHref("/gallery", locale), label: en ? "Gallery" : "Galleri" },
    { href: publicHref("/resources", locale), label: t.resources },
    ...(!renderOnly ? [{ href: publicHref("/contact", locale), label: t.contact }] : []),
    { href: publicHref("/about", locale), label: en ? "About Us" : "Om oss" },
  ];
  const primaryLinks = marketingLinks;
  const showNavigation = !renderOnly || home || publicInformationPath(path);
  function link(item: HeaderLink) {
    const active =
      path === item.href ||
      (item.href !== "/app" && path.startsWith(item.href + "/")) ||
      (item.href === "/app/library" && path.startsWith("/app/tools/")) ||
      (item.href === "/app/library" && path === "/app");
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        onNavigate={event => {
          setMenuOpen(false);
          if (path === item.href) return;
          event.preventDefault();
          transitionToPage(() => router.push(item.href));
        }}
      >
        {item.label}
      </Link>
    );
  }

  return (
    <>
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <header
        ref={header}
        className={(home ? "vg-header home-masthead" : "vg-header") + (showNavigation ? "" : " vg-render-only")}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setMenuOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && menuOpen) {
            event.preventDefault();
            setMenuOpen(false);
            menuButton.current?.focus();
          }
        }}
      >
        <div className="vg-bar">
          <Link
            href={publicHref("/", locale)}
            className="vg-brand"
            onNavigate={event => {
              const href = publicHref("/", locale);
              if (path === href) return;
              event.preventDefault();
              transitionToPage(() => router.push(href));
            }}
            aria-label={en ? "VastuNord home" : "VastuNord hjem"}
          >
            {(["olive", "ivory"] as const).map((tone) => (
              <Image
                key={tone}
                unoptimized
                className={"vg-logo-" + (tone === "olive" ? "teal" : tone)}
                src={"/brand/vastunord-primary-" + tone + ".svg"}
                alt=""
                width={217}
                height={20}
              />
            ))}
          </Link>
          {showNavigation && <nav
            aria-label={en ? "Primary navigation" : "Hovednavigasjon"}
            className="vg-primary"
          >
            {primaryLinks.map(link)}
          </nav>}
          <Preferences key={locale+theme} locale={locale} theme={theme} signedIn={signedIn} showTheme />
          <button
            type="button"
            className="vg-prana"
            aria-label={en ? "Ask Prāṇa" : "Spør Prāṇa"}
            aria-haspopup="dialog"
            onClick={() => {
              setMenuOpen(false);
              window.dispatchEvent(new Event("vn:open-prana"));
            }}
          >
            <PranaMark/>
            <span>{en ? "Ask Prāṇa" : "Spør Prāṇa"}</span>
          </button>
          {showNavigation && <><button
            className="vg-menu-toggle"
            type="button"
            ref={menuButton}
            aria-expanded={menuOpen}
            aria-controls="vg-menu"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            >
              <path
                d={
                  menuOpen ? "M5 5l14 14M19 5 5 19" : "M3 6h18M3 12h18M3 18h18"
                }
              />
            </svg>
            <span>{t.menu}</span>
          </button>
          <nav
            hidden={!menuOpen}
            id="vg-menu"
            className="vg-panel"
            aria-label={t.menu}
          >
            {primaryLinks.map(link)}
          </nav></>}
        </div>
      </header>
    </>
  );
}
