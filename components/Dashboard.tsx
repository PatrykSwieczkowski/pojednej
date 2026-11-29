"use client";

import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { formatCountdown, formatPolishDate, nextWarsawMidnight, puzzleNumber, warsawDate } from "@/lib/date";
import { dailyShareText, statusOf, visibleStreak, type GameState } from "@/lib/game";
import { FEATURES } from "@/lib/features";
import { useNow } from "@/lib/hooks";
import { MODES, RELEASED_MODES, isReleased } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { loadGame, loadStats, playedState, type PlayedState } from "@/lib/storage";
import { SCENES } from "./game/CinemaHall";
import { RightIcon, WrongIcon } from "./icons";

const ART: Record<Mode, { src: string; focus: string }> = {
  movies: { src: SCENES.cinema.back, focus: "57% 38%" },
  games: { src: SCENES.room.back, focus: "56% 46%" },
  music: { src: "/cinema/music.png", focus: "22% 45%" },
};

function days(count: number) {
  return count === 1 ? "1 dzień" : `${count} dni`;
}

function Status({ state }: { state: PlayedState }) {
  if (state?.status === "won")
    return (
      <span className="flex items-center gap-1.5 font-bold text-[#7fe0a2]">
        <RightIcon size={18} /> Trafione w {state.attempts}. próbie
      </span>
    );
  if (state?.status === "lost")
    return (
      <span className="flex items-center gap-1.5 font-bold text-[#ff9b8f]">
        <WrongIcon size={18} /> Tym razem się nie udało
      </span>
    );
  if (state?.status === "playing") return <span>W trakcie, wykorzystane próby: {state.attempts} z 6</span>;
  return <span>Dzisiejsza zagadka czeka</span>;
}

function action(state: PlayedState) {
  if (state?.status === "playing") return "Graj dalej";
  if (state) return "Zobacz wynik";
  return "Zagraj";
}

function SoonCard({ mode }: { mode: Mode }) {
  const copy = MODES[mode];
  return (
    <article data-mode={mode} data-soon="" aria-label={`${copy.label}: wkrótce`} className="dash-card dash-soon">
      <Image
        src={ART[mode].src}
        alt=""
        aria-hidden="true"
        fill
        unoptimized
        draggable={false}
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="dash-art"
        style={{ objectPosition: ART[mode].focus }}
      />
      <div className="dash-body">
        <h2 className="dash-title font-display text-[2.75rem] leading-[0.85] font-black tracking-[-0.015em] lg:text-[5rem]">
          {copy.label}
        </h2>
        <p className="dash-tagline text-text-soft">{copy.tagline}</p>
      </div>
      <p className="dash-soon-band font-display font-black">Soon</p>
    </article>
  );
}

function ModeCard({ mode, date }: { mode: Mode; date?: string }) {
  if (!isReleased(mode)) return <SoonCard mode={mode} />;
  const copy = MODES[mode];
  const number = date ? puzzleNumber(date) : null;
  const state = date ? playedState(mode, date) : null;
  const streak = date && number ? visibleStreak(loadStats(mode), number) : 0;
  const cta = action(state);

  return (
    <article data-mode={mode} className="dash-card group">
      <Image
        src={ART[mode].src}
        alt=""
        aria-hidden="true"
        fill
        unoptimized
        preload
        draggable={false}
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="dash-art"
        style={{ objectPosition: ART[mode].focus }}
      />
      <div className="dash-body">
        <p className="dash-meta tabular font-display text-base font-bold text-text-soft lg:text-xl">
          {date && (
            <>
              {copy.show} #{number}
              <span className="ml-3 font-sans text-sm font-normal">{formatPolishDate(date)}</span>
            </>
          )}
        </p>
        <h2 className="dash-title font-display text-[2.75rem] leading-[0.85] font-black tracking-[-0.015em] lg:text-[5rem]">
          {copy.label}
        </h2>
        <p className="dash-tagline text-text-soft">{copy.tagline}</p>
        <div className="dash-status flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <Status state={state} />
          {streak > 0 && <span className="text-text-soft">Seria: {days(streak)}</span>}
        </div>
        <Link
          href={copy.path}
          aria-label={`${cta}: ${copy.label}`}
          className="dash-cta inline-flex h-11 items-center justify-center rounded-full bg-accent px-5 font-display text-xl font-bold text-accent-ink no-underline transition-[filter] hover:brightness-110 lg:h-12 lg:px-6"
        >
          {cta}
        </Link>
        <Link
          href={`/archive/${mode}`}
          aria-label={`Archiwum: ${copy.label}`}
          className="dash-archive inline-flex items-center font-display text-lg font-bold text-text-soft no-underline transition-colors hover:text-text lg:h-12 lg:rounded-full lg:border-2 lg:border-line lg:px-5 lg:hover:border-text-soft"
        >
          Archiwum
        </Link>
      </div>
    </article>
  );
}

function DaySummary({ date }: { date: string }) {
  const [copied, setCopied] = useState(false);
  const games = RELEASED_MODES.map((mode) => [mode, loadGame(mode, date)] as [Mode, GameState]);
  if (games.some(([, game]) => statusOf(game) === "playing")) return null;
  const won = games.filter(([, game]) => statusOf(game) === "won").length;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(dailyShareText(puzzleNumber(date), games));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <section
      aria-label="Podsumowanie dnia"
      className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-2xl border border-line bg-raised px-5 py-3"
    >
      <p className="font-display text-2xl font-bold">
        Komplet na dziś. Trafione:{" "}
        <span className="tabular">
          {won} z {games.length}
        </span>
      </p>
      <button
        type="button"
        onClick={copy}
        className="inline-flex h-11 items-center rounded-full border-2 border-line px-5 font-display text-lg font-bold text-text transition-colors hover:border-text-soft"
      >
        {copied ? "Skopiowano" : "Kopiuj wszystkie wyniki"}
      </button>
    </section>
  );
}

function Layout({ date, countdown }: { date?: string; countdown: string }) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 pb-5 sm:px-6 lg:pb-8">
      <h1 className="sr-only">pojednej.com, dzisiejsze zagadki</h1>
      <div className="grid flex-1 auto-rows-fr gap-4 lg:grid-cols-3 lg:gap-5">
        <ModeCard mode="movies" date={date} />
        <ModeCard mode="games" date={date} />
        <ModeCard mode="music" date={date} />
      </div>
      {FEATURES.higherLower && (
        <Link href="/movies/higher-lower" data-mode="movies" className="dash-duel">
          <span className="dash-duel-text">
            <span className="dash-duel-title font-display">Wyżej czy niżej</span>
            <span className="text-text-soft">Który film jest starszy, a który lepiej oceniany? Graj bez limitu.</span>
          </span>
          <span className="dash-duel-cta font-display">Graj</span>
        </Link>
      )}
      {date && FEATURES.dailySummary && <DaySummary date={date} />}
      <p className="flex items-baseline justify-center gap-3 text-text-soft">
        Nowe zagadki za
        <span className="tabular font-display text-2xl font-bold text-text" role="timer">
          {countdown}
        </span>
      </p>
    </div>
  );
}

export function DashboardSkeleton() {
  return <Layout countdown="--:--:--" />;
}

export function Dashboard() {
  const now = useNow();
  const left = Math.max(0, nextWarsawMidnight(now).getTime() - now.getTime());
  return <Layout date={warsawDate(now)} countdown={formatCountdown(left)} />;
}
