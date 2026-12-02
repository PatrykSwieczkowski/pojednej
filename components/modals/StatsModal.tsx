"use client";

import { useState } from "react";
import { MAX_ATTEMPTS, visibleStreak, winRate } from "@/lib/game";
import { warsawDate, puzzleNumber } from "@/lib/date";
import { RELEASED_MODES } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { loadStats, playedState } from "@/lib/storage";
import { Modal } from "./Modal";
import { modeCopy, tr, useLocale } from "@/lib/i18n";

function Figure({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm leading-tight text-text-soft">{label}</dt>
      <dd className="tabular font-display text-[2.75rem] leading-none font-black">{value}</dd>
    </div>
  );
}

export function StatsModal({
  mode: initial,
  open,
  onClose,
  switchable = false,
}: {
  mode: Mode;
  open: boolean;
  onClose: () => void;
  switchable?: boolean;
}) {
  const locale = useLocale();
  const [mode, setMode] = useState(initial);
  const stats = loadStats(mode);
  const today = warsawDate();
  const todayNumber = puzzleNumber(today);
  const todayState = playedState(mode, today);
  const highlight = todayState?.status === "won" ? todayState.attempts - 1 : -1;
  const max = Math.max(1, ...stats.distribution);
  const losses = stats.played - stats.won;

  return (
    <Modal open={open} title={`${tr("Statystyki: ", locale)}${modeCopy(mode, locale).label}`} onClose={onClose}>
      <div data-mode={mode}>
        {switchable && (
          <div role="group" aria-label={tr("Tryb statystyk", locale)} className="mb-5 flex gap-2">
            {RELEASED_MODES.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={key === mode}
                onClick={() => setMode(key)}
                className={`h-9 rounded-full px-4 font-display text-lg font-bold transition-colors ${
                  key === mode ? "bg-accent text-accent-ink" : "border border-line text-text-soft hover:text-text"
                }`}
              >
                {modeCopy(key, locale).label}
              </button>
            ))}
          </div>
        )}
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
          <Figure value={stats.played} label={tr("Rozegrane", locale)} />
          <Figure value={`${winRate(stats)}%`} label={tr("Wygrane", locale)} />
          <Figure value={visibleStreak(stats, todayNumber)} label={tr("Seria", locale)} />
          <Figure value={stats.maxStreak} label={tr("Najdłuższa seria", locale)} />
        </dl>

        <h3 className="mt-7 mb-3 font-display text-xl font-bold">{tr("Wygrane według próby", locale)}</h3>
        {stats.won === 0 ? (
          <p className="text-text-soft">{modeCopy(mode, locale).firstWin}</p>
        ) : (
          <ol className="space-y-1.5" aria-label={tr("Rozkład wygranych według numeru próby", locale)}>
            {stats.distribution.slice(0, MAX_ATTEMPTS).map((count, index) => {
              const current = index === highlight;
              return (
                <li key={index} className="flex items-center gap-3" title={tr(`Próba ${index + 1}: ${count}`, locale)}>
                  <span className="tabular w-4 shrink-0 text-right font-display text-lg font-bold text-text-soft">
                    {index + 1}
                  </span>
                  <span className="flex h-7 flex-1 items-center gap-2">
                    <span
                      className={`h-full rounded-r-[4px] ${current ? "bg-accent" : "bg-ticket-deep/70"}`}
                      style={{ width: count === 0 ? "2px" : `${Math.max(4, (count / max) * 100)}%` }}
                    />
                    <span className={`tabular text-sm ${current ? "font-bold text-text" : "text-text-soft"}`}>
                      {count}
                      <span className="sr-only">
                        {" "}
                        {locale === "en" ? (count === 1 ? "win" : "wins") : count === 1 ? "wygrana" : "wygranych"}
                      </span>
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {losses > 0 && (
          <p className="mt-3 text-sm text-text-soft">
            {tr("Przegrane", locale)}: <span className="tabular">{losses}</span>
          </p>
        )}
        <p className="mt-6 text-sm text-text-soft">
          {tr(
            "Statystyki liczą tylko codzienne zagadki i zapisują się w tej przeglądarce. Archiwum nie zmienia serii.",
            locale,
          )}
        </p>
      </div>
    </Modal>
  );
}
