"use client";

import { useCallback, useState, type ReactNode } from "react";
import { dateForNumber, warsawDate } from "@/lib/date";
import { useMounted } from "@/lib/hooks";
import type { Mode } from "@/lib/search";
import { hasSeenHelp, markHelpSeen } from "@/lib/storage";
import { ArchiveList } from "./archive/ArchiveList";
import { Game } from "./game/Game";
import { HowToPlay } from "./modals/HowToPlay";
import { SettingsModal } from "./modals/Settings";
import { StatsModal } from "./modals/StatsModal";
import { SiteHeader } from "./SiteHeader";
import Link from "next/link";

type Panel = "help" | "settings" | "stats" | null;

function Shell({ mode, children }: { mode: Mode; children: (open: (panel: Panel) => void) => ReactNode }) {
  const [panel, setPanel] = useState<Panel>(() => (hasSeenHelp() ? null : "help"));

  const close = () => {
    if (panel === "help") markHelpSeen();
    setPanel(null);
  };

  return (
    <div data-mode={mode} className="min-h-dvh">
      <SiteHeader
        mode={mode}
        onHelp={() => setPanel("help")}
        onStats={() => setPanel("stats")}
        onSettings={() => setPanel("settings")}
      />
      <main>{children(setPanel)}</main>
      <HowToPlay open={panel === "help"} onClose={close} />
      {panel === "settings" && <SettingsModal open onClose={close} />}
      {panel === "stats" && <StatsModal mode={mode} open onClose={close} />}
    </div>
  );
}

function DailyGame({ mode, onStats }: { mode: Mode; onStats: () => void }) {
  const [date, setDate] = useState(() => warsawDate());
  const refresh = useCallback(() => setDate(warsawDate()), []);
  return <Game key={`${mode}-${date}`} mode={mode} date={date} onDayChange={refresh} onStats={onStats} />;
}

export function DailyPage({ mode }: { mode: Mode }) {
  const mounted = useMounted();
  return (
    <Shell mode={mode}>
      {(open) => (mounted ? <DailyGame mode={mode} onStats={() => open("stats")} /> : <GameSkeleton />)}
    </Shell>
  );
}

export function ArchiveListPage({ mode }: { mode: Mode }) {
  const mounted = useMounted();
  return <Shell mode={mode}>{() => (mounted ? <ArchiveList mode={mode} /> : null)}</Shell>;
}

export function ArchiveGamePage({ mode, number }: { mode: Mode; number: number }) {
  const mounted = useMounted();
  return (
    <Shell mode={mode}>
      {(open) => (
        <>
          <div className="mx-auto w-full max-w-6xl px-4 pb-3 sm:px-6">
            <Link href={`/archive/${mode}`} className="text-text-soft hover:text-text">
              Wróć do archiwum
            </Link>
          </div>
          {mounted ? (
            <Game mode={mode} date={dateForNumber(number)} archive onStats={() => open("stats")} />
          ) : (
            <GameSkeleton />
          )}
        </>
      )}
    </Shell>
  );
}

export function GameSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-x-10 gap-y-5 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="-mx-4 aspect-video bg-black sm:mx-0 sm:rounded-[10px]" />
      <div className="h-96 rounded-[14px] bg-ticket/20" />
    </div>
  );
}
