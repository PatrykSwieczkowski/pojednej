"use client";

import { useConvex, useMutation, useQuery } from "convex/react";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import { formatCountdown, nextWarsawMidnight, puzzleNumber } from "@/lib/date";
import {
  addAttempt,
  recordResult,
  revealedCount,
  shareText,
  statusOf,
  visibleStreak,
  type Attempt,
  type GameState,
} from "@/lib/game";
import { useKeyboardInset, useNow } from "@/lib/hooks";
import { FEATURES } from "@/lib/features";
import { typewriter } from "@/lib/fonts";
import { MODES, RELEASED_MODES, lineCount, shownLines, titleMode } from "@/lib/modes";
import { formatTitle, type Mode, type TitleEntry } from "@/lib/search";
import { loadGame, loadStats, playedState, playerId, saveGame, saveStats } from "@/lib/storage";
import { showRewardedAd } from "@/lib/ads";
import { BookStack } from "./BookStack";
import { Celebration } from "./Celebration";
import { Credits } from "./Credits";
import { CurtainEnding, type EndingProps } from "./Ending";
import { ArcadeEnding } from "./GameEndings";
import { CinemaHall, sceneOf } from "./CinemaHall";
import { FrameStage, type Frame } from "./FrameStage";
import { FrameStrip } from "./FrameStrip";
import { GuessInput } from "./GuessInput";
import { AdPlaceholder, HintBoard } from "./Hints";
import { LyricsSheet } from "./LyricsSheet";
import type { Distribution } from "./OthersChart";
import { ResultPanel } from "./ResultPanel";
import { StickyNote } from "./StickyNote";
import { Ticket } from "./Ticket";
import { modeCopy, tr, useLocale } from "@/lib/i18n";

function Countdown({
  label,
  onElapsed,
  tone = "paper",
}: {
  label: string;
  onElapsed?: () => void;
  tone?: "paper" | "dark";
}) {
  const [target] = useState(() => nextWarsawMidnight().getTime());
  const now = useNow();
  const left = Math.max(0, target - now.getTime());
  useEffect(() => {
    if (left === 0) onElapsed?.();
  }, [left, onElapsed]);
  return (
    <p
      className={`flex items-baseline gap-3 ${tone === "paper" ? "justify-between text-sm whitespace-nowrap text-ticket-soft" : "whitespace-nowrap text-xs text-text-soft"}`}
    >
      {label}
      <span
        className={`tabular font-display font-bold ${tone === "paper" ? "text-2xl text-ticket-ink" : "text-base text-text"}`}
        role="timer"
      >
        {formatCountdown(left)}
      </span>
    </p>
  );
}

export function beatPercent(others: Distribution | null, attemptsUsed: number) {
  if (!others || others.total < 2) return null;
  const worse = others.counts.slice(attemptsUsed).reduce((sum, count) => sum + count, 0);
  return Math.round((worse / others.total) * 100);
}

export function Game({
  mode,
  date,
  archive = false,
  onDayChange,
  onStats,
}: {
  mode: Mode;
  date: string;
  archive?: boolean;
  onDayChange?: () => void;
  onStats?: () => void;
}) {
  const locale = useLocale();
  const copy = modeCopy(mode, locale);
  const group = copy.group;
  const lineView = copy.view === "lines";
  const unit = mode === "music" ? "linijkę" : lineView ? "wskazówkę" : "kadr";
  const convex = useConvex();
  const [game, setGame] = useState<GameState>(() => loadGame(mode, date, archive));
  const [active, setActive] = useState(() => Math.max(0, revealedCount(game) - 1));
  const [known, setKnown] = useState<Frame[]>([]);
  const [shakeKey, setShakeKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  useKeyboardInset();

  const status = statusOf(game);
  const revealed = revealedCount(game);
  const number = puzzleNumber(date);

  const titles = useQuery(api.game.titles, { mode: titleMode(mode) }) as TitleEntry[] | undefined;
  const puzzle = useQuery(api.game.puzzle, { mode, date, revealed: Math.min(6, revealed) });
  const available = useQuery(api.game.available, archive ? "skip" : { date });
  const attemptIds = game.attempts.map((attempt) => (attempt.kind === "skip" ? null : attempt.titleId));
  const result = useQuery(api.game.result, status === "playing" ? "skip" : { mode, date, attempts: attemptIds });
  const [others, setOthers] = useState<Distribution | null>(null);
  const [recordedAt, setRecordedAt] = useState(0);
  const [celebrate, setCelebrate] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [finishedNow, setFinishedNow] = useState(false);
  const [slow, setSlow] = useState(false);
  const [adOpen, setAdOpen] = useState(false);
  const [hintBusy, setHintBusy] = useState(false);
  const recordPlay = useMutation(api.game.recordPlay);

  const [lastPuzzle, setLastPuzzle] = useState<typeof puzzle>(undefined);
  if (
    puzzle &&
    (!lastPuzzle ||
      puzzle.date !== lastPuzzle.date ||
      puzzle.frames.length !== lastPuzzle.frames.length ||
      puzzle.lines.length !== lastPuzzle.lines.length)
  )
    setLastPuzzle(puzzle);
  const current = puzzle ?? lastPuzzle;
  const lineTotal = current?.lineTotal || lineCount(mode);
  if (puzzle?.frames && puzzle.frames.length > known.length) setKnown(puzzle.frames);

  useEffect(() => {
    if (status === "playing") return;
    let active = true;
    convex
      .query(api.game.distribution, { mode, date, player: playerId() ?? undefined })
      .then((data) => {
        if (active) setOthers(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [convex, mode, date, status, recordedAt]);

  useEffect(() => {
    if (!finishedNow) return;
    const id = window.setTimeout(() => setEndOpen(true), 1400);
    return () => window.clearTimeout(id);
  }, [finishedNow]);

  const showSummaryAgain = useEffectEvent(() => {
    if (FEATURES.endScreen && statusOf(game) !== "playing") setEndOpen(true);
  });
  useEffect(() => {
    const id = window.setTimeout(() => showSummaryAgain(), 600);
    return () => window.clearTimeout(id);
  }, []);

  const loading = puzzle === undefined;
  useEffect(() => {
    if (!loading) return;
    const id = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(id);
  }, [loading]);

  const frameCount = status === "playing" ? revealed : 6;
  useEffect(() => {
    if (!FEATURES.arrowKeys || lineView) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable=true]")) return;
      if (event.key === "ArrowRight") setActive((current) => Math.min(frameCount - 1, current + 1));
      if (event.key === "ArrowLeft") setActive((current) => Math.max(0, current - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lineView, frameCount]);

  const excluded = useMemo(
    () => new Set(game.attempts.flatMap((attempt) => (attempt.kind === "skip" ? [] : [attempt.titleId]))),
    [game.attempts],
  );

  const commit = (attempt: Attempt) => {
    let next = addAttempt(game, attempt);
    if (next === game) return;
    const nextStatus = statusOf(next);
    if (nextStatus !== "playing" && !next.recorded) {
      if (!archive) saveStats(mode, recordResult(loadStats(mode), next, number));
      next = { ...next, recorded: true };
      const player = playerId();
      if (player) {
        const ids = next.attempts.map((item) => (item.kind === "skip" ? null : item.titleId));
        recordPlay({ mode, date, player, attempts: ids })
          .then(() => setRecordedAt(Date.now()))
          .catch(() => {});
      }
    }
    saveGame(mode, date, next, archive);
    setGame(next);
    const nextRevealed = revealedCount(next);
    if (nextStatus === "playing") setActive(nextRevealed - 1);
    else setActive(Math.min(next.attempts.length, 6) - 1);
    if (attempt.kind === "correct" && FEATURES.celebration) setCelebrate(true);
    if (nextStatus !== "playing" && FEATURES.endScreen) setFinishedNow(true);
    if (attempt.kind === "correct")
      setAnnouncement(`${locale === "en" ? "Correct, it's" : "Brawo, to"} ${attempt.label}.`);
    else if (nextStatus === "lost") setAnnouncement(tr("Koniec prób. Odsłaniam tytuł.", locale));
    else
      setAnnouncement(
        `${attempt.kind === "skip" ? (locale === "en" ? "Skipped" : "Pominięto") : locale === "en" ? "Incorrect" : "Źle"}. ${locale === "en" ? "Revealed" : "Odsłonięto"} ${locale === "en" ? (lineView ? "clue" : "frame") : unit} ${lineView ? shownLines(mode, nextRevealed, lineTotal) : nextRevealed}.`,
      );
  };

  const guess = async (entry: TitleEntry) => {
    setPending(true);
    try {
      const { correct } = await convex.query(api.game.checkGuess, { mode, date, titleId: entry.id });
      const label = formatTitle(entry, locale);
      commit(correct ? { kind: "correct", titleId: entry.id, label } : { kind: "wrong", titleId: entry.id, label });
      if (!correct) {
        setShakeKey((value) => value + 1);
        if (FEATURES.vibration) navigator.vibrate?.(90);
      }
    } catch {
      setAnnouncement(tr("Nie udało się sprawdzić odpowiedzi. Sprawdź połączenie i spróbuj ponownie.", locale));
    } finally {
      setPending(false);
    }
  };

  const unlocked = game.hints ?? [];
  const hintLabels = current?.hints ?? [];
  const nextHint = hintLabels[unlocked.length];
  const showHints = FEATURES.adHints && status === "playing" && (hintLabels.length > 0 || unlocked.length > 0);

  const revealHint = async () => {
    setAdOpen(false);
    setHintBusy(true);
    try {
      const hint = await convex.query(api.game.hint, { mode, date, index: unlocked.length });
      if (!hint) return;
      setGame((current) => {
        const next = { ...current, hints: [...(current.hints ?? []), hint] };
        saveGame(mode, date, next, archive);
        return next;
      });
      setAnnouncement(`${locale === "en" ? "Hint" : "Podpowiedź"}. ${tr(hint.label, locale)}: ${hint.value}.`);
    } catch {
      setAnnouncement(tr("Nie udało się wczytać podpowiedzi. Sprawdź połączenie i spróbuj ponownie.", locale));
    } finally {
      setHintBusy(false);
    }
  };

  const unlockHint = async () => {
    setHintBusy(true);
    const outcome = await showRewardedAd("hint");
    setHintBusy(false);
    if (outcome === "viewed") await revealHint();
    else if (outcome === "unavailable") setAdOpen(true);
  };

  if (puzzle === null) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-5xl font-black">
          {archive ? tr("Nie ma takiej zagadki", locale) : copy.missing}
        </h1>
        <p className="mt-4 text-text-soft">
          {archive
            ? tr("Ta zagadka nie istnieje albo nie została jeszcze opublikowana.", locale)
            : tr("Nie ma zagadki na dziś. Zajrzyj trochę później.", locale)}
        </p>
      </div>
    );
  }

  const frames: Frame[] = status === "playing" ? known.slice(0, revealed) : (result?.frames ?? known);
  const shownFrame = frames[active] || frames.length === 0 ? active : frames.length - 1;
  const share = shareText(mode, number, game, archive, locale);
  const nextMode =
    FEATURES.nextMode && !archive && status !== "playing"
      ? RELEASED_MODES.find((other) => {
          const played = playedState(other, date);
          return (
            other !== mode &&
            played?.status !== "won" &&
            played?.status !== "lost" &&
            (available ? available.includes(other) : other === MODES[other].group)
          );
        })
      : undefined;
  const ending: EndingProps | null =
    endOpen && status !== "playing"
      ? {
          mode,
          date,
          archive,
          status,
          attempts: game.attempts,
          result,
          streak: archive ? 0 : visibleStreak(loadStats(mode), number),
          next: nextMode ? { href: MODES[nextMode].path, label: modeCopy(nextMode, locale).label } : undefined,
          beat: status === "won" ? beatPercent(others, game.attempts.length) : null,
          onClose: () => setEndOpen(false),
        }
      : null;
  const AttemptsBoard =
    mode === "plot" ? StickyNote : group === "movies" ? Ticket : group === "music" ? BookStack : StickyNote;
  const music = mode === "music";
  const lines = status === "playing" ? (current?.lines ?? []) : (result?.lines ?? current?.lines ?? []);

  return (
    <div
      className={`${mode === "plot" ? typewriter.variable : ""} flex min-h-0 flex-1 flex-col lg:pb-0 ${
        status !== "playing"
          ? "pb-[13rem] sm:pb-[15rem]"
          : showHints
            ? "game-hints pb-[8rem] sm:pb-[8.5rem]"
            : "pb-[5.25rem] sm:pb-[5.75rem]"
      }`}
    >
      <h1 className="sr-only">
        pojednej.com, {copy.label}, {copy.show.toLowerCase()} {locale === "en" ? "number" : "numer"} {number}
      </h1>
      <CinemaHall
        scene={sceneOf(mode)}
        lights={status === "playing" ? "dim" : "up"}
        note={
          loading && slow
            ? tr("Wolne połączenie, wciąż wczytuję zagadkę", locale)
            : puzzle?.sample
              ? music
                ? tr("Przykładowa zagadka z tekstem zastępczym", locale)
                : lineView
                  ? tr("Przykładowa zagadka", locale)
                  : tr("Przykładowa zagadka z kadrami zastępczymi", locale)
              : undefined
        }
        overlay={!ending ? undefined : group === "games" ? <ArcadeEnding {...ending} /> : <CurtainEnding {...ending} />}
        screen={
          music ? (
            <LyricsSheet lines={lines} revealed={status === "playing" ? revealed : lines.length} />
          ) : mode === "cast" || mode === "plot" ? (
            <Credits
              kind={mode}
              lines={lines}
              total={lineTotal}
              revealed={status === "playing" ? shownLines(mode, revealed, lineTotal) : lines.length}
            />
          ) : (
            <FrameStage frame={frames[shownFrame]} index={shownFrame} alt={copy.frameAlt} />
          )
        }
        strip={
          lineView ? null : (
            <FrameStrip
              revealed={status === "playing" ? revealed : frames.length}
              active={active}
              onSelect={setActive}
            />
          )
        }
        ticket={
          <AttemptsBoard
            show={copy.show}
            number={number}
            dateLabel={new Intl.DateTimeFormat(locale === "en" ? "en-US" : "pl-PL", {
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "Europe/Warsaw",
            }).format(new Date(`${date}T12:00:00Z`))}
            attempts={game.attempts}
            status={status}
            endedLabel={copy.ended}
            footer={
              !archive && status !== "playing" && group === "movies" ? (
                <Countdown label={copy.next} onElapsed={onDayChange ?? (() => {})} />
              ) : undefined
            }
          />
        }
      />
      <div
        data-typewriter={mode === "plot" && status === "playing" ? "" : undefined}
        className={`${mode === "plot" ? typewriter.variable : ""} answer-bar fixed inset-x-0 bottom-(--kb,0px) z-20 border-t border-line bg-ground/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:inset-x-auto sm:bottom-[calc(var(--kb,0px)+1rem)] sm:left-1/2 sm:w-[min(40rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:rounded-2xl sm:border sm:px-4 sm:pb-3 sm:shadow-(--shadow)`}
      >
        {showHints && <HintBoard labels={hintLabels} unlocked={unlocked} busy={hintBusy} onUnlock={unlockHint} />}
        {status === "playing" ? (
          <GuessInput
            titles={titles}
            placeholder={copy.placeholder}
            disabled={pending || !titles}
            excluded={excluded}
            shakeKey={shakeKey}
            onGuess={guess}
            onSkip={() => commit({ kind: "skip" })}
            skipLabel={`${locale === "en" ? "Skip" : "Pomiń"} ${locale === "en" ? (lineView ? "clue" : "frame") : unit}`}
          />
        ) : (
          <ResultPanel
            result={result}
            status={status}
            attemptsUsed={game.attempts.length}
            share={share}
            onStats={onStats}
            others={others}
            next={nextMode ? { href: MODES[nextMode].path, label: modeCopy(nextMode, locale).label } : undefined}
            extra={
              !archive ? (
                <div
                  className={
                    [group === "movies" && "lg:hidden", nextMode && "sr-only"].filter(Boolean).join(" ") || undefined
                  }
                >
                  <Countdown tone="dark" label={copy.next} onElapsed={group === "movies" ? undefined : onDayChange} />
                </div>
              ) : undefined
            }
          />
        )}
      </div>
      {adOpen && nextHint && <AdPlaceholder label={nextHint} onReward={revealHint} onClose={() => setAdOpen(false)} />}
      {celebrate && <Celebration />}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
