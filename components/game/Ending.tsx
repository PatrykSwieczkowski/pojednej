"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useEffect, useEffectEvent, useId, useRef, type RefObject } from "react";
import { api } from "@/convex/_generated/api";
import { puzzleNumber, warsawDate } from "@/lib/date";
import { MODES } from "@/lib/modes";
import { MAX_ATTEMPTS, type Attempt, type GameStatus } from "@/lib/game";
import type { Mode } from "@/lib/search";
import { playedState } from "@/lib/storage";
import type { PuzzleResult } from "./ResultPanel";
import { useLocale } from "@/lib/i18n";

export type EndingProps = {
  mode: Mode;
  date: string;
  archive: boolean;
  status: Exclude<GameStatus, "playing">;
  attempts: Attempt[];
  result: PuzzleResult | null | undefined;
  streak: number;
  next?: { href: string; label: string };
  beat?: number | null;
  onClose: () => void;
};

export function days(count: number, locale: "pl" | "en" = "pl") {
  return locale === "en" ? `${count} ${count === 1 ? "day" : "days"}` : count === 1 ? "1 dzień" : `${count} dni`;
}

function waitingLabel(count: number, locale: "pl" | "en") {
  if (locale === "en") return `${count} ${count === 1 ? "unplayed puzzle" : "unplayed puzzles"} still in the archive`;
  if (count === 1) return "W archiwum czeka jeszcze 1 zagadka";
  const tens = count % 100;
  const ones = count % 10;
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return `W archiwum czekają jeszcze ${count} zagadki`;
  return `W archiwum czeka jeszcze ${count} zagadek`;
}

export function useEnding({ mode, date, archive, status, attempts, onClose }: EndingProps) {
  const locale = useLocale();
  const past = useQuery(api.game.archive, { mode });
  const today = warsawDate();
  const waiting = (past ?? []).filter((row) => row.date !== date && row.date !== today && !playedState(mode, row.date));
  const nextArchive = waiting[0];
  const primary = useRef<HTMLAnchorElement>(null);
  const titleId = useId();
  const won = status === "won";
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const id = window.setTimeout(() => primary.current?.focus(), 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return {
    primary,
    info: {
      titleId,
      won,
      heading: locale === "en" ? (won ? "Well done!" : "Not this time") : won ? "Brawo!" : "Tym razem nie wyszło",
      verdict:
        locale === "en"
          ? won
            ? `Solved on attempt ${attempts.length}`
            : "No correct guess this time"
          : won
            ? `Trafione w ${attempts.length}. próbie`
            : "Tym razem bez trafienia",
      score:
        locale === "en"
          ? `Your result: ${won ? `${attempts.length} of ${MAX_ATTEMPTS}` : "not solved"}`
          : `Twój wynik: ${won ? `${attempts.length} z ${MAX_ATTEMPTS}` : "bez trafienia"}`,
      archiveHref: archive && nextArchive ? `/archive/${mode}/${nextArchive.number}` : `/archive/${mode}`,
      archiveLabel:
        archive && nextArchive
          ? locale === "en"
            ? `Next from the archive: #${nextArchive.number}`
            : `Następna z archiwum: #${nextArchive.number}`
          : locale === "en"
            ? "Play an older puzzle"
            : "Nadrób zaległe w archiwum",
      archiveNote:
        past === undefined
          ? null
          : waiting.length
            ? waitingLabel(waiting.length, locale)
            : locale === "en"
              ? "You've played every older puzzle"
              : "Wszystkie wcześniejsze zagadki masz za sobą",
      number: puzzleNumber(date),
      slots: waiting.slice(0, 3),
      waitingCount: past === undefined ? null : waiting.length,
    },
  };
}

export function Squares({
  attempts,
  label,
  className,
}: {
  attempts: Attempt[];
  label: string;
  className: (kind?: Attempt["kind"]) => string;
}) {
  return (
    <p role="img" aria-label={label} className="flex justify-center gap-[0.35em]">
      {Array.from({ length: MAX_ATTEMPTS }, (_, index) => (
        <span key={index} aria-hidden="true" className={className(attempts[index]?.kind)} />
      ))}
    </p>
  );
}

const FILM_SQUARE = (kind?: Attempt["kind"]) =>
  `size-[0.9em] rounded-[2px] ${kind === "correct" ? "bg-[#4fbf7a]" : kind === "wrong" ? "bg-[#d9483b]" : kind === "skip" ? "bg-[#f4ece4]/45" : "border border-[#f4ece4]/35"}`;

const PAPER_SQUARE = (kind?: Attempt["kind"]) =>
  `size-[0.9em] rounded-[2px] ${kind === "correct" ? "bg-[#1d7a45]" : kind === "wrong" ? "bg-[#b3261e]" : kind === "skip" ? "bg-current opacity-40" : "border-2 border-current opacity-30"}`;

function Actions({
  ending,
  primaryRef,
  next,
  onClose,
  primaryClass,
  secondaryClass,
  backClass,
  backLabel,
}: {
  ending: ReturnType<typeof useEnding>["info"];
  primaryRef: RefObject<HTMLAnchorElement | null>;
  next?: EndingProps["next"];
  onClose: () => void;
  primaryClass: string;
  secondaryClass: string;
  backClass: string;
  backLabel: string;
}) {
  const locale = useLocale();
  return (
    <nav aria-label={locale === "en" ? "What's next" : "Co dalej"} className="flex flex-col items-center gap-[0.6em]">
      {next && (
        <Link ref={primaryRef} href={next.href} className={primaryClass}>
          {locale === "en" ? "Play now: " : "Zagraj teraz: "}
          {next.label}
        </Link>
      )}
      <Link
        ref={next ? undefined : primaryRef}
        href={ending.archiveHref}
        className={next ? secondaryClass : primaryClass}
      >
        {ending.archiveLabel}
        {ending.archiveNote && <span className="block text-[0.7em] font-normal opacity-75">{ending.archiveNote}</span>}
      </Link>
      <button
        type="button"
        onClick={onClose}
        aria-label={locale === "en" ? "Back to puzzle" : "Wróć do zagadki"}
        className={backClass}
      >
        {backLabel}
      </button>
    </nav>
  );
}

export function CurtainEnding(props: EndingProps) {
  const locale = useLocale();
  const { primary, info: ending } = useEnding(props);
  const { mode, result, attempts, streak, archive, next, onClose } = props;

  return (
    <section role="dialog" aria-labelledby={ending.titleId} className={`ending-curtain is-${MODES[mode].group}`}>
      <div aria-hidden="true" className="ending-curtain-left" />
      <div aria-hidden="true" className="ending-curtain-right" />
      <div className="ending-curtain-content">
        <h2 id={ending.titleId} className="ending-curtain-heading">
          {ending.heading}
        </h2>
        <p className="ending-curtain-sub">
          {locale === "en" ? (ending.won ? "It was" : "The answer is") : ending.won ? "To był" : "Odpowiedź to"}
        </p>
        <p className="ending-curtain-title">
          {result
            ? locale === "en"
              ? (result.englishTitle ?? result.title)
              : result.title
            : locale === "en"
              ? "Revealing the answer"
              : "Odsłaniam tytuł"}
        </p>
        {result && <p className="ending-curtain-year">{result.year}</p>}
        <p className="ending-curtain-sub">
          {ending.verdict}
          {!archive && streak > 0 ? (locale === "en" ? `, ${streak}-day streak` : `, seria ${days(streak)}`) : ""}
        </p>
        <Squares attempts={attempts} label={ending.score} className={mode === "movies" ? FILM_SQUARE : PAPER_SQUARE} />
        <Actions
          ending={ending}
          primaryRef={primary}
          next={next}
          onClose={onClose}
          primaryClass="ending-curtain-primary"
          secondaryClass="ending-curtain-secondary"
          backClass="ending-curtain-back"
          backLabel={locale === "en" ? "Back to puzzle" : "Wróć do zagadki"}
        />
      </div>
    </section>
  );
}
