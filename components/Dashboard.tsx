"use client";

import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { formatCountdown, nextWarsawMidnight, puzzleNumber, warsawDate } from "@/lib/date";
import { dailyShareText, statusOf, visibleStreak, type GameState } from "@/lib/game";
import { FEATURES } from "@/lib/features";
import { useNow } from "@/lib/hooks";
import { MODES, RELEASED_MODES, isReleased } from "@/lib/modes";
import type { Mode, TitleMode } from "@/lib/search";
import { loadGame, loadStats, casePlayed, gridPlayed, playedState, type PlayedState } from "@/lib/storage";
import { SCENES } from "./game/CinemaHall";
import { RightIcon, WrongIcon } from "./icons";
import { modeCopy, tr, useLocale } from "@/lib/i18n";

const ART: Record<TitleMode, { src: string; focus: string }> = {
  movies: { src: SCENES.cinema.back, focus: "57% 38%" },
  games: { src: SCENES.room.back, focus: "56% 46%" },
  music: { src: "/cinema/music.png", focus: "22% 45%" },
};

function days(count: number, locale: "pl" | "en") {
  return locale === "en" ? `${count} ${count === 1 ? "day" : "days"}` : count === 1 ? "1 dzień" : `${count} dni`;
}

function Status({
  state,
  total = 6,
  kind = "daily",
}: {
  state: PlayedState;
  total?: number;
  kind?: "daily" | "detective" | "grid";
}) {
  const locale = useLocale();
  if (state?.status === "won")
    return (
      <span className="flex items-center gap-1.5 font-bold text-[#7fe0a2]">
        <RightIcon size={18} />
        {kind === "grid"
          ? tr(`Wypełniono planszę w ${state.attempts} próbach`, locale)
          : kind === "detective"
            ? tr(`Sprawa rozwiązana po ${state.attempts} akcjach`, locale)
            : tr(`Trafione w ${state.attempts}. próbie`, locale)}
      </span>
    );
  if (state?.status === "lost")
    return (
      <span className="flex items-center gap-1.5 font-bold text-[#ff9b8f]">
        <WrongIcon size={18} /> {tr("Tym razem się nie udało", locale)}
      </span>
    );
  if (state?.status === "playing")
    return <span>{tr(`W trakcie, wykorzystane próby: ${state.attempts} z ${total}`, locale)}</span>;
  return <span>{tr("Dzisiejsza zagadka czeka", locale)}</span>;
}

function action(state: PlayedState, locale: "pl" | "en") {
  if (state?.status === "playing") return tr("Graj dalej", locale);
  if (state) return tr("Zobacz wynik", locale);
  return tr("Zagraj", locale);
}

function SoonCard({ mode }: { mode: TitleMode }) {
  const locale = useLocale();
  const copy = modeCopy(mode, locale);
  return (
    <article
      data-mode={mode}
      data-soon=""
      aria-label={`${copy.label}: ${locale === "en" ? "coming soon" : "wkrótce"}`}
      className="dash-card dash-soon"
    >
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
      <p className="dash-soon-band font-display font-black">{locale === "en" ? "Coming soon" : "Soon"}</p>
    </article>
  );
}

function ModeCard({ group, date }: { group: TitleMode; date?: string }) {
  const locale = useLocale();
  if (!isReleased(group)) return <SoonCard mode={group} />;
  const mode = group;
  const copy = modeCopy(mode, locale);
  const number = date ? puzzleNumber(date) : null;
  const state = date ? playedState(mode, date) : null;
  const streak = date && number ? visibleStreak(loadStats(mode), number) : 0;
  const cta = action(state, locale);

  return (
    <article data-mode={mode} className="dash-card group">
      <Image
        src={ART[group].src}
        alt=""
        aria-hidden="true"
        fill
        unoptimized
        preload
        draggable={false}
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="dash-art"
        style={{ objectPosition: ART[group].focus }}
      />
      <div className="dash-body">
        <p className="dash-meta tabular font-display text-base font-bold text-text-soft lg:text-xl">
          {date && (
            <>
              {copy.show} #{number}
              <span className="ml-3 font-sans text-sm font-normal">
                {new Intl.DateTimeFormat(locale === "en" ? "en-US" : "pl-PL", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "Europe/Warsaw",
                }).format(new Date(`${date}T12:00:00Z`))}
              </span>
            </>
          )}
        </p>
        <h2 className="dash-title font-display text-[2.75rem] leading-[0.85] font-black tracking-[-0.015em] lg:text-[5rem]">
          {copy.label}
        </h2>
        <p className="dash-tagline text-text-soft">{copy.tagline}</p>
        <div className="dash-status flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <Status state={state} />
          {streak > 0 && (
            <span className="text-text-soft">
              {locale === "en" ? "Streak" : "Seria"}: {days(streak, locale)}
            </span>
          )}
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
          aria-label={`${tr("Archiwum", locale)}: ${copy.label}`}
          className="dash-archive inline-flex items-center font-display text-lg font-bold text-text-soft no-underline transition-colors hover:text-text lg:h-12 lg:rounded-full lg:border-2 lg:border-line lg:px-5 lg:hover:border-text-soft"
        >
          {tr("Archiwum", locale)}
        </Link>
      </div>
    </article>
  );
}

function HigherLowerCard() {
  const locale = useLocale();
  return (
    <article data-mode="duel" className="dash-card">
      <Image
        src="/cinema/lobby.png"
        alt=""
        aria-hidden="true"
        fill
        unoptimized
        preload
        draggable={false}
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="dash-art"
        style={{ objectPosition: "66% 40%" }}
      />
      <div className="dash-higher-lower-body">
        <h2 className="dash-higher-lower-title font-display">
          {locale === "en" ? "Higher or lower" : "Wyżej czy niżej"}
        </h2>
        <p className="dash-higher-lower-description">
          {locale === "en"
            ? "Compare movies by release year and box office."
            : "Porównuj filmy pod względem wieku i zarobków."}
        </p>
        <Link href="/movies/higher-lower" className="dash-higher-lower-cta font-display">
          {tr("Graj", locale)}
        </Link>
      </div>
    </article>
  );
}

type Mini = { key: string; mode: string; title: string; text: string; href: string; art: string; focus: string };

const MINI_GAMES: Mini[] = [
  {
    key: "cast",
    mode: "cast",
    title: "Obsada",
    text: "Zgadnij film po napisach końcowych",
    href: MODES.cast.path,
    art: "/cinema/hall.png",
    focus: "50% 22%",
  },
  {
    key: "plot",
    mode: "plot",
    title: "Fabuła",
    text: "Zgadnij film po opisie z maszyny do pisania",
    href: MODES.plot.path,
    art: "/cinema/desk.png",
    focus: "62% 30%",
  },
  {
    key: "detective",
    mode: "detective",
    title: "Detektyw",
    text: "Zgadnij film po poszlakach z kolejnych prób",
    href: "/movies/detective",
    art: "/cinema/office.png",
    focus: "60% 35%",
  },
  {
    key: "grid",
    mode: "grid",
    title: "Siatka",
    text: "Dziewięć kratek, dziewięć pasujących filmów",
    href: "/movies/grid",
    art: "/cinema/casting.png",
    focus: "60% 30%",
  },
];

type MiniState = "ready" | "soon" | "loading";

function MiniCard({ game, date, available }: { game: Mini; date?: string; available?: Mode[] }) {
  const locale = useLocale();
  const localizedGame = { ...game, title: tr(game.title, locale), text: tr(game.text, locale) };
  const daily = game.key === "cast" || game.key === "plot";
  const detective = game.key === "detective";
  const grid = game.key === "grid";
  const state =
    daily && date
      ? playedState(game.key as Mode, date)
      : detective && date
        ? casePlayed(date)
        : grid && date
          ? gridPlayed(date)
          : null;
  const cta = daily || detective || grid ? action(state, locale) : tr("Graj", locale);
  const status: MiniState =
    !daily || state
      ? "ready"
      : available === undefined
        ? "loading"
        : available.includes(game.key as Mode)
          ? "ready"
          : "soon";
  return (
    <article data-mode={game.mode} data-soon={status === "soon" ? "" : undefined} className="dash-mini">
      <Image
        src={game.art}
        alt=""
        aria-hidden="true"
        fill
        unoptimized
        draggable={false}
        sizes="(min-width: 640px) 33vw, 100vw"
        className="dash-mini-art"
        style={{ objectPosition: game.focus }}
      />
      <div className="dash-mini-body">
        <h3 className="dash-mini-title font-display">{localizedGame.title}</h3>
        <p className="dash-mini-text">{localizedGame.text}</p>
        {(daily || detective || grid) && state && (
          <p className="dash-mini-status">
            <Status
              state={state}
              total={detective ? 8 : grid ? 9 : 6}
              kind={detective ? "detective" : grid ? "grid" : "daily"}
            />
          </p>
        )}
      </div>
      {status === "soon" ? (
        <p className="dash-mini-soon font-display">{tr("Nowa zagadka już wkrótce", locale)}</p>
      ) : status === "loading" ? (
        <span aria-hidden="true" className="dash-mini-cta is-loading font-display">
          {cta}
        </span>
      ) : (
        <Link href={game.href} aria-label={`${cta}: ${game.title}`} className="dash-mini-cta font-display">
          {cta}
        </Link>
      )}
    </article>
  );
}

function MiniGames({ date, available }: { date?: string; available?: Mode[] }) {
  const locale = useLocale();
  return (
    <section aria-labelledby="mini-games" className="dash-minis">
      <h2 id="mini-games" className="dash-minis-heading font-display">
        {tr("Więcej gier z filmami", locale)}
      </h2>
      <div className="dash-minis-grid">
        {MINI_GAMES.map((game) => (
          <MiniCard key={game.key} game={game} date={date} available={available} />
        ))}
      </div>
    </section>
  );
}

function DaySummary({ date }: { date: string }) {
  const locale = useLocale();
  const [copied, setCopied] = useState(false);
  const games = RELEASED_MODES.map((mode) => [mode, loadGame(mode, date)] as [Mode, GameState]).filter(
    ([, game]) => game.attempts.length > 0,
  );
  if (games.length < 2 || games.some(([, game]) => statusOf(game) === "playing")) return null;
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
        {tr("Dzisiejsze wyniki. Trafione:", locale)}{" "}
        <span className="tabular">
          {won} z {games.length}
        </span>
      </p>
      <button
        type="button"
        onClick={copy}
        className="inline-flex h-11 items-center rounded-full border-2 border-line px-5 font-display text-lg font-bold text-text transition-colors hover:border-text-soft"
      >
        {tr(copied ? "Skopiowano" : "Kopiuj wszystkie wyniki", locale)}
      </button>
    </section>
  );
}

function Layout({ date, countdown, available }: { date?: string; countdown: string; available?: Mode[] }) {
  const locale = useLocale();
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 pb-5 sm:px-6 lg:pb-8">
      <h1 className="sr-only">pojednej.com, {tr("dzisiejsze zagadki", locale)}</h1>
      <div className="grid flex-1 auto-rows-fr gap-4 lg:grid-cols-3 lg:gap-5">
        <ModeCard group="movies" date={date} />
        <ModeCard group="games" date={date} />
        <HigherLowerCard />
      </div>
      <MiniGames date={date} available={available} />
      {date && FEATURES.dailySummary && <DaySummary date={date} />}
      <p className="flex items-baseline justify-center gap-3 text-text-soft">
        {tr("Nowe zagadki za", locale)}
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
  const date = warsawDate(now);
  const available = useQuery(api.game.available, { date });
  return <Layout date={date} countdown={formatCountdown(left)} available={available} />;
}
