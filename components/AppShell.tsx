"use client";

import { useCallback, useState, type ReactNode } from "react";
import { dateForNumber, warsawDate } from "@/lib/date";
import { useMounted } from "@/lib/hooks";
import { MODES } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { hasSeenHelp, markHelpSeen } from "@/lib/storage";
import { ArchiveList } from "./archive/ArchiveList";
import { Detective } from "./detective/Detective";
import { MovieGrid } from "./grid/MovieGrid";
import { Duel } from "./duel/Duel";
import { CinemaHall, sceneOf } from "./game/CinemaHall";
import { Dashboard, DashboardSkeleton } from "./Dashboard";
import { Game } from "./game/Game";
import { HowToPlay, type HelpTopic } from "./modals/HowToPlay";
import { SettingsModal } from "./modals/Settings";
import { StatsModal } from "./modals/StatsModal";
import { SiteHeader } from "./SiteHeader";
import Link from "next/link";

type Panel = "help" | "settings" | "stats" | null;

function Shell({
  mode,
  help,
  fit = false,
  fill = false,
  className,
  children,
}: {
  mode?: Mode;
  help?: HelpTopic;
  fit?: boolean;
  fill?: boolean;
  className?: string;
  children: (open: (panel: Panel) => void) => ReactNode;
}) {
  const [panel, setPanel] = useState<Panel>(() => (hasSeenHelp() ? null : "help"));

  const close = () => {
    if (panel === "help") markHelpSeen();
    setPanel(null);
  };

  return (
    <div
      data-mode={mode}
      className={[
        fit ? "relative flex h-dvh flex-col overflow-hidden" : fill ? "flex min-h-dvh flex-col" : "min-h-dvh",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className={fit ? "scene-header" : undefined}>
        <SiteHeader
          mode={mode}
          onHelp={() => setPanel("help")}
          onStats={() => setPanel("stats")}
          onSettings={() => setPanel("settings")}
        />
      </div>
      <main className={fit ? "flex min-h-0 flex-1 flex-col" : fill ? "flex flex-1 flex-col" : undefined}>
        {children(setPanel)}
      </main>
      <HowToPlay open={panel === "help"} onClose={close} mode={help ?? mode} />
      {panel === "settings" && <SettingsModal open onClose={close} />}
      {panel === "stats" && <StatsModal mode={mode ?? "movies"} switchable={!mode} open onClose={close} />}
    </div>
  );
}

function DailyGame({ mode, onStats }: { mode: Mode; onStats: () => void }) {
  const [date, setDate] = useState(() => warsawDate());
  const refresh = useCallback(() => setDate(warsawDate()), []);
  return <Game key={`${mode}-${date}`} mode={mode} date={date} onDayChange={refresh} onStats={onStats} />;
}

export function HomePage() {
  const mounted = useMounted();
  return <Shell fill>{() => (mounted ? <Dashboard /> : <DashboardSkeleton />)}</Shell>;
}

export function DailyPage({ mode }: { mode: Mode }) {
  const mounted = useMounted();
  return (
    <Shell mode={mode} fit>
      {(open) => (mounted ? <DailyGame mode={mode} onStats={() => open("stats")} /> : <GameSkeleton mode={mode} />)}
    </Shell>
  );
}

export function ArchiveListPage({ mode }: { mode: Mode }) {
  const mounted = useMounted();
  return (
    <Shell mode={mode} className={MODES[mode].group === "music" ? undefined : "archive-page"}>
      {() => (mounted ? <ArchiveList mode={mode} /> : null)}
    </Shell>
  );
}

export function GridPage() {
  const mounted = useMounted();
  return (
    <Shell mode="movies" help="grid" className="detective-page">
      {() => (mounted ? <MovieGrid /> : null)}
    </Shell>
  );
}

export function DetectivePage() {
  const mounted = useMounted();
  return (
    <Shell mode="movies" help="detective" className="detective-page">
      {() => (mounted ? <Detective /> : null)}
    </Shell>
  );
}

export function DuelPage() {
  const mounted = useMounted();
  return (
    <Shell mode="movies" help="duel" className="duel-page">
      {() => (mounted ? <Duel /> : null)}
    </Shell>
  );
}

export function ArchiveGamePage({ mode, number }: { mode: Mode; number: number }) {
  const mounted = useMounted();
  return (
    <Shell mode={mode} fit>
      {(open) => (
        <>
          <div className="mx-auto w-full max-w-6xl flex-none px-4 pb-2 sm:px-6 lg:absolute lg:top-[3.4rem] lg:left-5 lg:z-30 lg:mx-0 lg:w-auto lg:px-0 lg:[text-shadow:0_2px_10px_rgb(0_0_0/0.7)]">
            <Link href={`/archive/${mode}`} className="text-text-soft hover:text-text">
              Wróć do archiwum
            </Link>
          </div>
          {mounted ? (
            <Game mode={mode} date={dateForNumber(number)} archive onStats={() => open("stats")} />
          ) : (
            <GameSkeleton mode={mode} />
          )}
        </>
      )}
    </Shell>
  );
}

export function GameSkeleton({ mode = "movies" }: { mode?: Mode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CinemaHall scene={sceneOf(mode)} lights="dim" screen={null} strip={null} ticket={null} />
    </div>
  );
}
