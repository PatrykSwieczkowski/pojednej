"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { MODES } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { ArchiveIcon, HelpIcon, SettingsIcon, StatsIcon } from "./icons";
import { Logo } from "./Logo";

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

export function SiteHeader({
  mode,
  onHelp,
  onStats,
  onSettings,
}: {
  mode: Mode;
  onHelp: () => void;
  onStats: () => void;
  onSettings: () => void;
}) {
  return (
    <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-2 gap-y-2 px-4 py-3 sm:flex-nowrap sm:gap-4 sm:px-6">
      <Link
        href={MODES[mode].path}
        aria-label="pojednej.com, dzisiejsza zagadka"
        className="mr-auto text-text no-underline"
      >
        <Logo className="text-[1.625rem] sm:text-[2rem]" />
      </Link>
      <nav aria-label="Tryb gry" className="order-last w-full sm:order-none sm:w-auto">
        <ul className="grid grid-cols-2 rounded-full border border-line p-1 sm:flex">
          {(Object.keys(MODES) as Mode[]).map((key) => {
            const active = key === mode;
            return (
              <li key={key}>
                <Link
                  href={MODES[key].path}
                  aria-current={active ? "page" : undefined}
                  data-mode={key}
                  className={`flex h-9 items-center justify-center rounded-full px-3.5 font-display text-lg font-bold no-underline transition-colors sm:px-5 ${
                    active ? "bg-accent text-accent-ink" : "text-text-soft hover:text-text"
                  }`}
                >
                  {MODES[key].label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="flex items-center">
        <IconButton label="Jak grać" onClick={onHelp}>
          <HelpIcon />
        </IconButton>
        <Link
          href={`/archive/${mode}`}
          aria-label="Archiwum"
          title="Archiwum"
          className="grid size-11 place-items-center rounded-full text-text-soft transition-colors hover:bg-raised hover:text-text"
        >
          <ArchiveIcon />
        </Link>
        <IconButton label="Statystyki" onClick={onStats}>
          <StatsIcon />
        </IconButton>
        <IconButton label="Ustawienia" onClick={onSettings}>
          <SettingsIcon />
        </IconButton>
      </div>
    </header>
  );
}
