"use client";

import Link from "next/link";
import type { ReactNode } from "react";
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
  mode?: Mode;
  onHelp: () => void;
  onStats: () => void;
  onSettings: () => void;
}) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6">
      <Link href="/" aria-label="pojednej.com, strona główna" className="mr-auto text-text no-underline">
        <Logo className="text-[1.625rem] sm:text-[2rem]" />
      </Link>
      <div className="flex items-center">
        <IconButton label="Jak grać" onClick={onHelp}>
          <HelpIcon />
        </IconButton>
        {mode && (
          <>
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
          </>
        )}
        <IconButton label="Ustawienia" onClick={onSettings}>
          <SettingsIcon />
        </IconButton>
      </div>
    </header>
  );
}
