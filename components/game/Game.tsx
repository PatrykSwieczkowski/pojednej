"use client";

import { useConvex, useQuery } from "convex/react";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import { formatCountdown, formatPolishDate, nextWarsawMidnight, puzzleNumber } from "@/lib/date";
import { addAttempt, recordResult, revealedCount, shareText, statusOf, type Attempt, type GameState } from "@/lib/game";
import { useKeyboardInset, useNow } from "@/lib/hooks";
import { MODES } from "@/lib/modes";
import { formatTitle, type Mode, type TitleEntry } from "@/lib/search";
import { loadGame, loadStats, saveGame, saveStats } from "@/lib/storage";
import { FrameStage, type Frame } from "./FrameStage";
import { FrameStrip } from "./FrameStrip";
import { GuessInput } from "./GuessInput";
import { ResultPanel } from "./ResultPanel";
import { Ticket } from "./Ticket";

function Countdown({ label, onElapsed }: { label: string; onElapsed: () => void }) {
  const [target] = useState(() => nextWarsawMidnight().getTime());
  const now = useNow();
  const left = Math.max(0, target - now.getTime());
  useEffect(() => {
    if (left === 0) onElapsed();
  }, [left, onElapsed]);
  return (
    <p className="flex items-baseline justify-between gap-3 text-ticket-soft">
      {label}
      <span className="tabular font-display text-2xl font-bold text-ticket-ink" role="timer">
        {formatCountdown(left)}
      </span>
    </p>
  );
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
  const copy = MODES[mode];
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

  const titles = useQuery(api.game.titles, { mode }) as TitleEntry[] | undefined;
  const puzzle = useQuery(api.game.puzzle, { mode, date, revealed: Math.min(6, revealed + 1) });
  const attemptIds = game.attempts.map((attempt) => (attempt.kind === "skip" ? null : attempt.titleId));
  const result = useQuery(api.game.result, status === "playing" ? "skip" : { mode, date, attempts: attemptIds });

  if (puzzle?.frames && puzzle.frames.length > known.length) setKnown(puzzle.frames);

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
    }
    saveGame(mode, date, next, archive);
    setGame(next);
    const nextRevealed = revealedCount(next);
    if (nextStatus === "playing") setActive(nextRevealed - 1);
    else setActive(Math.min(next.attempts.length, 6) - 1);
    if (attempt.kind === "correct") setAnnouncement(`Brawo, to ${attempt.label}.`);
    else if (nextStatus === "lost") setAnnouncement("Koniec prób. Odsłaniam tytuł.");
    else setAnnouncement(`${attempt.kind === "skip" ? "Pominięto" : "Źle"}. Odsłonięto kadr ${nextRevealed}.`);
  };

  const guess = async (entry: TitleEntry) => {
    setPending(true);
    try {
      const { correct } = await convex.query(api.game.checkGuess, { mode, date, titleId: entry.id });
      const label = formatTitle(entry);
      commit(correct ? { kind: "correct", titleId: entry.id, label } : { kind: "wrong", titleId: entry.id, label });
      if (!correct) setShakeKey((value) => value + 1);
    } catch {
      setAnnouncement("Nie udało się sprawdzić odpowiedzi. Sprawdź połączenie i spróbuj ponownie.");
    } finally {
      setPending(false);
    }
  };

  if (puzzle === null) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-5xl font-black">{archive ? "Nie ma takiej zagadki" : copy.missing}</h1>
        <p className="mt-4 text-text-soft">
          {archive
            ? "Ta zagadka nie istnieje albo nie została jeszcze opublikowana."
            : "Nie ma zagadki na dziś. Zajrzyj trochę później."}
        </p>
      </div>
    );
  }

  const frames: Frame[] = status === "playing" ? known.slice(0, revealed) : (result?.frames ?? known);
  const nextFrame = status === "playing" ? known[revealed] : undefined;
  const share = shareText(mode, number, game, archive);

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-x-10 gap-y-5 px-4 pb-36 sm:px-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:pb-16">
      <h1 className="sr-only">
        pojednej.com, {copy.label}, {copy.show.toLowerCase()} numer {number}
      </h1>
      <div className="space-y-4">
        <FrameStage frame={frames[active]} index={active} alt={copy.frameAlt} next={nextFrame} />
        <FrameStrip revealed={status === "playing" ? revealed : frames.length} active={active} onSelect={setActive} />
        {puzzle?.sample && (
          <p className="text-sm text-text-soft">
            Przykładowa zagadka z kadrami zastępczymi. Prawdziwe kadry dodasz w panelu admina.
          </p>
        )}
      </div>

      <div className="space-y-5 lg:row-span-2">
        {status !== "playing" && (
          <ResultPanel
            result={result}
            status={status}
            attemptsUsed={game.attempts.length}
            share={share}
            onStats={onStats}
          />
        )}
        <Ticket
          show={copy.show}
          number={number}
          dateLabel={formatPolishDate(date)}
          attempts={game.attempts}
          status={status}
          endedLabel={copy.ended}
          footer={
            !archive && status !== "playing" ? (
              <Countdown label={copy.next} onElapsed={onDayChange ?? (() => {})} />
            ) : undefined
          }
        />
        {status === "playing" && (
          <div className="fixed inset-x-0 bottom-(--kb,0px) z-20 border-t border-line bg-ground/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <div className="mx-auto max-w-xl lg:max-w-none">
              <GuessInput
                titles={titles}
                placeholder={copy.placeholder}
                disabled={pending || !titles}
                excluded={excluded}
                shakeKey={shakeKey}
                onGuess={guess}
                onSkip={() => commit({ kind: "skip" })}
              />
            </div>
          </div>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
