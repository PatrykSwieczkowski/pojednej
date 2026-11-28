"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { formatPolishDate, warsawDate } from "@/lib/date";
import { MODES } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { playedState, type PlayedState } from "@/lib/storage";
import { RightIcon, WrongIcon } from "../icons";

function StatusLine({ state, isToday }: { state: PlayedState; isToday: boolean }) {
  if (state?.status === "won")
    return (
      <span className="flex items-center gap-1.5 font-bold text-[#1d7a45]">
        <RightIcon size={16} /> Wygrana w {state.attempts}. próbie
      </span>
    );
  if (state?.status === "lost")
    return (
      <span className="flex items-center gap-1.5 font-bold text-[#b3261e]">
        <WrongIcon size={16} /> Przegrana
      </span>
    );
  if (state?.status === "playing") return <span className="text-ticket-soft">W trakcie</span>;
  return <span className="text-ticket-soft">{isToday ? "Dzisiejsza zagadka" : "Do rozegrania"}</span>;
}

export function ArchiveList({ mode }: { mode: Mode }) {
  const copy = MODES[mode];
  const puzzles = useQuery(api.game.archive, { mode });
  const today = warsawDate();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
      <h1 className="font-display text-5xl leading-none font-black tracking-[-0.015em] sm:text-6xl">
        Archiwum: {copy.label}
      </h1>
      <p className="mt-3 max-w-[60ch] text-text-soft">
        Zagraj w poprzednie zagadki. Wyniki z archiwum zapisują się osobno i nie zmieniają serii ani statystyk.
      </p>

      {puzzles === undefined ? (
        <p className="mt-8 text-text-soft" role="status">
          Wczytuję archiwum
        </p>
      ) : puzzles.length === 0 ? (
        <p className="mt-8">Archiwum jest jeszcze puste. Pierwsza zagadka pojawi się tu dzień po publikacji.</p>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {puzzles.map((puzzle) => {
            const isToday = puzzle.date === today;
            const href = isToday ? copy.path : `/archive/${mode}/${puzzle.number}`;
            return (
              <li key={puzzle.date}>
                <Link
                  href={href}
                  className="ticket-notch group flex items-center justify-between gap-4 rounded-[14px] bg-ticket px-5 py-4 text-ticket-ink no-underline shadow-(--shadow) transition-transform hover:-translate-y-0.5"
                >
                  <span>
                    <span className="block font-display text-3xl leading-none font-black">
                      {copy.show} <span className="tabular">#{puzzle.number}</span>
                    </span>
                    <span className="mt-1 block text-sm text-ticket-soft">{formatPolishDate(puzzle.date)}</span>
                  </span>
                  <span className="text-right text-sm">
                    <StatusLine state={playedState(mode, puzzle.date)} isToday={isToday} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
