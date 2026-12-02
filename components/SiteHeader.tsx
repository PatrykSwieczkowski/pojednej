"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Mode } from "@/lib/search";
import { ArchiveIcon, HelpIcon, SettingsIcon, StatsIcon } from "./icons";
import { Logo } from "./Logo";
import { tr, useLocale } from "@/lib/i18n";

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-11 place-items-center rounded-full text-text-soft transition-colors hover:bg-raised hover:text-text"
    >
      {children}
    </button>
  );
}

function navigateToLocale(locale: "pl" | "en", target: string) {
  document.cookie = `locale=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
  window.location.href = target;
}

export function SiteHeader({
  mode,
  onHelp,
  onStats,
  onSettings,
}: {
  mode?: Mode;
  onHelp: () => void;
  onStats: () => void;
  onSettings: () => void;
}) {
  const locale = useLocale();
  const switchLanguage = (nextLocale: "pl" | "en") => {
    if (nextLocale === locale) return;
    const pathname = window.location.pathname.replace(/^\/(en|pl)(?=\/|$)/, "") || "/";
    const target = nextLocale === "en" ? `/en${pathname === "/" ? "" : pathname}` : pathname;
    navigateToLocale(nextLocale, `${target}${window.location.search}${window.location.hash}`);
  };
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6">
      <Link href="/" aria-label={tr("pojednej.com, strona główna", locale)} className="mr-auto text-text no-underline">
        <Logo className="text-[1.625rem] sm:text-[2rem]" />
      </Link>
      <div className="flex items-center">
        <IconButton label={tr("Jak grać", locale)} onClick={onHelp}>
          <HelpIcon />
        </IconButton>
        {mode && (
          <>
            <Link
              href={`/archive/${mode}`}
              aria-label={tr("Archiwum", locale)}
              title={tr("Archiwum", locale)}
              className="grid size-11 place-items-center rounded-full text-text-soft transition-colors hover:bg-raised hover:text-text"
            >
              <ArchiveIcon />
            </Link>
          </>
        )}
        <IconButton label={tr("Statystyki", locale)} onClick={onStats}>
          <StatsIcon />
        </IconButton>
        <IconButton label={tr("Ustawienia", locale)} onClick={onSettings}>
          <SettingsIcon />
        </IconButton>
        <div
          aria-label={locale === "en" ? "Language" : "Język"}
          role="group"
          className="ml-1 flex h-11 items-center gap-1 border-l border-line pl-3 sm:ml-2 sm:pl-4"
        >
          {(["pl", "en"] as const).map((option, index) => (
            <span key={option} className="flex h-full items-center gap-1">
              {index > 0 && (
                <span aria-hidden="true" className="select-none text-xs text-text-soft/50">
                  /
                </span>
              )}
              <button
                type="button"
                onClick={() => switchLanguage(option)}
                aria-label={option === "en" ? "English" : "Polski"}
                aria-pressed={locale === option}
                className={`relative grid h-11 min-w-8 place-items-center px-1 font-display text-[0.7rem] font-bold tracking-[0.08em] transition-colors after:absolute after:inset-x-1 after:bottom-1 after:h-px after:origin-center after:scale-x-0 after:bg-accent after:transition-transform hover:text-text focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${locale === option ? "text-accent after:scale-x-100" : "text-text-soft"}`}
              >
                {option.toUpperCase()}
              </button>
            </span>
          ))}
        </div>
      </div>
    </header>
  );
}
