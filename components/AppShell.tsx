"use client";

import { useCallback, useState, type ReactNode } from "react";
import { warsawDate } from "@/lib/date";
import { useMounted } from "@/lib/hooks";
import type { Mode } from "@/lib/search";
import { hasSeenHelp, markHelpSeen } from "@/lib/storage";
import { Game } from "./game/Game";
import { HowToPlay } from "./modals/HowToPlay";
import { SettingsModal } from "./modals/Settings";
import { SiteHeader } from "./SiteHeader";

type Panel = "help" | "settings" | null;

function Shell({ mode, children }: { mode: Mode; children: (open: (panel: Panel) => void) => ReactNode }) {
  const [panel, setPanel] = useState<Panel>(() => (hasSeenHelp() ? null : "help"));

  const close = () => {
    if (panel === "help") markHelpSeen();
    setPanel(null);
  };

  return (
    <div data-mode={mode} className="min-h-dvh">
      <SiteHeader mode={mode} onHelp={() => setPanel("help")} onSettings={() => setPanel("settings")} />
      <main>{children(setPanel)}</main>
      <HowToPlay open={panel === "help"} onClose={close} />
      {panel === "settings" && <SettingsModal open onClose={close} />}
    </div>
  );
}

function DailyGame({ mode }: { mode: Mode }) {
  const [date, setDate] = useState(() => warsawDate());
  const refresh = useCallback(() => setDate(warsawDate()), []);
  return <Game key={`${mode}-${date}`} mode={mode} date={date} onDayChange={refresh} />;
}

export function DailyPage({ mode }: { mode: Mode }) {
  const mounted = useMounted();
  return <Shell mode={mode}>{() => (mounted ? <DailyGame mode={mode} /> : <GameSkeleton />)}</Shell>;
}

export function GameSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-x-10 gap-y-5 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="-mx-4 aspect-video bg-black sm:mx-0 sm:rounded-[10px]" />
      <div className="h-96 rounded-[14px] bg-ticket/20" />
    </div>
  );
}
