"use client";

import { useQuery } from "convex/react";
import { VT323 } from "next/font/google";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import { formatPolishDate, warsawDate } from "@/lib/date";
import { FEATURES } from "@/lib/features";
import { MODES, groupOf } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { playedState, type PlayedState } from "@/lib/storage";
import { RightIcon, WrongIcon } from "../icons";

const pixel = VT323({ subsets: ["latin", "latin-ext"], weight: "400", display: "swap" });

function statusKind(state: PlayedState, isToday: boolean) {
  if (state?.status === "won") return "won";
  if (state?.status === "lost") return "lost";
  if (state?.status === "playing") return "playing";
  return isToday ? "today" : "new";
}

function StatusLine({ state, isToday }: { state: PlayedState; isToday: boolean }) {
  if (state?.status === "won")
    return (
      <>
        <RightIcon size={16} /> Wygrana w {state.attempts}. próbie
      </>
    );
  if (state?.status === "lost")
    return (
      <>
        <WrongIcon size={16} /> Przegrana
      </>
    );
  if (state?.status === "playing") return <>W trakcie</>;
  return <>{isToday ? "Dzisiejsza zagadka" : "Do rozegrania"}</>;
}

type Item = { show: string; number: number; date: string; state: PlayedState; isToday: boolean; href: string };

function Status({ state, isToday }: Pick<Item, "state" | "isToday">) {
  return (
    <span className={`archive-status is-${statusKind(state, isToday)}`}>
      <StatusLine state={state} isToday={isToday} />
    </span>
  );
}

function Tape({ show, number, date, state, isToday, href }: Item) {
  return (
    <Link href={href} className="archive-tape">
      <span className="archive-tape-label">
        <span className="archive-tape-title">
          {show} <span className="tabular">#{number}</span>
        </span>
        <span className="archive-tape-date">{formatPolishDate(date)}</span>
      </span>
      <span className="archive-tape-deck">
        <span aria-hidden="true" className="archive-tape-reel" />
        <Status state={state} isToday={isToday} />
        <span aria-hidden="true" className="archive-tape-reel" />
      </span>
    </Link>
  );
}

function Cartridge({ show, number, date, state, isToday, href }: Item) {
  return (
    <Link href={href} className="archive-cart">
      <span className="archive-cart-label">
        <span className="archive-cart-title">
          {show} <span className="tabular">#{number}</span>
        </span>
        <span className="archive-cart-date">{formatPolishDate(date)}</span>
        <Status state={state} isToday={isToday} />
      </span>
    </Link>
  );
}

function Ticket({ show, number, date, state, isToday, href }: Item) {
  return (
    <Link
      href={href}
      className="ticket-notch group flex items-center justify-between gap-4 rounded-[14px] bg-ticket px-5 py-4 text-ticket-ink no-underline shadow-(--shadow) transition-transform hover:-translate-y-0.5"
    >
      <span>
        <span className="block font-display text-3xl leading-none font-black">
          {show} <span className="tabular">#{number}</span>
        </span>
        <span className="mt-1 block text-sm text-ticket-soft">{formatPolishDate(date)}</span>
      </span>
      <span className="text-right text-sm">
        <Status state={state} isToday={isToday} />
      </span>
    </Link>
  );
}

const CARD = { movies: Tape, games: Cartridge, music: Ticket } as const;

export function ArchiveList({ mode }: { mode: Mode }) {
  const copy = MODES[mode];
  const puzzles = useQuery(api.game.archive, { mode });
  const today = warsawDate();
  const router = useRouter();
  const unplayed = (puzzles ?? []).filter((puzzle) => puzzle.date !== today && playedState(mode, puzzle.date) === null);
  const surprise = () => {
    const pick = unplayed[Math.floor(Math.random() * unplayed.length)];
    router.push(`/archive/${mode}/${pick.number}`);
  };
  const group = groupOf(mode);
  const Card = CARD[group];

  return (
    <div className={`archive is-${group} mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6`}>
      {group !== "music" && <div aria-hidden="true" className="archive-scene" />}
      <h1 className={`archive-heading ${group === "games" ? pixel.className : ""}`}>Archiwum: {copy.label}</h1>
      <p className="archive-lead">
        Zagraj w poprzednie zagadki. Wyniki z archiwum zapisują się osobno i nie zmieniają serii ani statystyk.
      </p>
      {FEATURES.randomArchive && unplayed.length > 0 && (
        <button
          type="button"
          onClick={surprise}
          className="mt-5 inline-flex h-11 items-center rounded-full bg-accent px-5 font-display text-lg font-bold text-accent-ink transition-[filter] hover:brightness-110"
        >
          Losuj nierozegraną ({unplayed.length})
        </button>
      )}

      {puzzles === undefined ? (
        <p className="mt-8 text-text-soft" role="status">
          Wczytuję archiwum
        </p>
      ) : puzzles.length === 0 ? (
        <p className="mt-8">Archiwum jest jeszcze puste. Pierwsza zagadka pojawi się tu dzień po publikacji.</p>
      ) : (
        <ul className={`archive-grid ${group === "games" ? pixel.className : ""}`}>
          {puzzles.map((puzzle) => {
            const isToday = puzzle.date === today;
            return (
              <li key={puzzle.date}>
                <Card
                  show={copy.show}
                  number={puzzle.number}
                  date={puzzle.date}
                  state={playedState(mode, puzzle.date)}
                  isToday={isToday}
                  href={isToday ? copy.path : `/archive/${mode}/${puzzle.number}`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
