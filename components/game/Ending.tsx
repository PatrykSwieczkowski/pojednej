"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useEffect, useEffectEvent, useId, useRef, type RefObject } from "react";
import { api } from "@/convex/_generated/api";
import { puzzleNumber, warsawDate } from "@/lib/date";
import { FEATURES } from "@/lib/features";
import { MAX_ATTEMPTS, type Attempt, type GameStatus } from "@/lib/game";
import { MODES } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { playedState } from "@/lib/storage";
import type { PuzzleResult } from "./ResultPanel";

export type EndingStyle = "screen" | "curtain";

export type EndingProps = {
  mode: Mode;
  date: string;
  archive: boolean;
  status: Exclude<GameStatus, "playing">;
  attempts: Attempt[];
  result: PuzzleResult | null | undefined;
  streak: number;
  next?: { href: string; label: string };
  onClose: () => void;
};

export function endingStyle(search: string): EndingStyle {
  const chosen = new URLSearchParams(search).get("koniec");
  if (chosen === "kurtyna") return "curtain";
  if (chosen === "ekran") return "screen";
  return FEATURES.endStyle;
}

function days(count: number) {
  return count === 1 ? "1 dzień" : `${count} dni`;
}

function waitingLabel(count: number) {
  if (count === 1) return "W archiwum czeka jeszcze 1 zagadka";
  const tens = count % 100;
  const ones = count % 10;
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return `W archiwum czekają jeszcze ${count} zagadki`;
  return `W archiwum czeka jeszcze ${count} zagadek`;
}

function useEnding({ mode, date, archive, status, attempts, onClose }: EndingProps) {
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
      heading: won ? "Brawo!" : "Tym razem nie wyszło",
      verdict: won ? `Trafione w ${attempts.length}. próbie` : "Tym razem bez trafienia",
      score: `Twój wynik: ${won ? `${attempts.length} z ${MAX_ATTEMPTS}` : "bez trafienia"}`,
      archiveHref: archive && nextArchive ? `/archive/${mode}/${nextArchive.number}` : `/archive/${mode}`,
      archiveLabel:
        archive && nextArchive ? `Następna z archiwum: #${nextArchive.number}` : "Nadrób zaległe w archiwum",
      archiveNote:
        past === undefined
          ? null
          : waiting.length
            ? waitingLabel(waiting.length)
            : "Wszystkie wcześniejsze zagadki masz za sobą",
      number: puzzleNumber(date),
    },
  };
}

function Squares({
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
  return (
    <nav aria-label="Co dalej" className="flex flex-col items-center gap-[0.6em]">
      {next && (
        <Link ref={primaryRef} href={next.href} className={primaryClass}>
          Zagraj teraz: {next.label}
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
      <button type="button" onClick={onClose} aria-label="Wróć do zagadki" className={backClass}>
        {backLabel}
      </button>
    </nav>
  );
}

export function ScreenEnding(props: EndingProps) {
  const { primary, info: ending } = useEnding(props);
  const { mode, result, attempts, streak, archive, next, onClose } = props;
  const copy = MODES[mode];

  if (mode === "games") {
    return (
      <section role="dialog" aria-labelledby={ending.titleId} className="ending-crt">
        <h2 id={ending.titleId} className="sr-only">
          {ending.heading}
        </h2>
        <div className="ending-crt-text">
          <p className="ending-crt-dim">
            {copy.show.toUpperCase()} #{ending.number} {ending.won ? "UKOŃCZONA" : "PRZEGRANA"}
          </p>
          <p className="ending-crt-title">{(result?.title ?? "Wczytywanie").toUpperCase()}</p>
          <p className="ending-crt-dim">
            {ending.verdict.toUpperCase()}
            {!archive && streak > 0 ? `, SERIA ${days(streak).toUpperCase()}` : ""}
          </p>
          <Squares
            attempts={attempts}
            label={ending.score}
            className={(kind) => `ending-crt-square ${kind ? `is-${kind}` : ""}`}
          />
          <Actions
            ending={ending}
            primaryRef={primary}
            next={next}
            onClose={onClose}
            primaryClass="ending-crt-option"
            secondaryClass="ending-crt-option"
            backClass="ending-crt-option"
            backLabel="Wróć do zrzutów"
          />
        </div>
      </section>
    );
  }

  return (
    <section
      role="dialog"
      aria-labelledby={ending.titleId}
      className={`ending-card ${mode === "music" ? "is-paper" : ""}`}
    >
      <h2 id={ending.titleId} className="sr-only">
        {ending.heading}
      </h2>
      <p className="ending-card-word">Koniec</p>
      <div aria-hidden="true" className="ending-card-rule" />
      <p className="ending-card-title">{result?.title ?? "Odsłaniam tytuł"}</p>
      <p className="ending-card-meta">
        {result ? `${result.year}, ` : ""}
        {ending.verdict.toLowerCase()}
        {!archive && streak > 0 ? `, seria ${days(streak)}` : ""}
      </p>
      <Squares attempts={attempts} label={ending.score} className={mode === "music" ? PAPER_SQUARE : FILM_SQUARE} />
      <Actions
        ending={ending}
        primaryRef={primary}
        next={next}
        onClose={onClose}
        primaryClass="ending-card-primary"
        secondaryClass="ending-card-secondary"
        backClass="ending-card-back"
        backLabel={mode === "music" ? "Wróć do tekstu" : "Wróć do kadrów"}
      />
    </section>
  );
}

export function CurtainEnding(props: EndingProps) {
  const { primary, info: ending } = useEnding(props);
  const { mode, result, attempts, streak, archive, next, onClose } = props;

  return (
    <section role="dialog" aria-labelledby={ending.titleId} className={`ending-curtain is-${mode}`}>
      <div aria-hidden="true" className="ending-curtain-left" />
      <div aria-hidden="true" className="ending-curtain-right" />
      <div className="ending-curtain-content">
        <h2 id={ending.titleId} className="ending-curtain-heading">
          {ending.heading}
        </h2>
        <p className="ending-curtain-sub">{ending.won ? "To był" : "Odpowiedź to"}</p>
        <p className="ending-curtain-title">{result?.title ?? "Odsłaniam tytuł"}</p>
        <p className="ending-curtain-sub">
          {result ? `${result.year}, ` : ""}
          {ending.verdict.toLowerCase()}
          {!archive && streak > 0 ? `, seria ${days(streak)}` : ""}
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
          backLabel="Wróć do zagadki"
        />
      </div>
    </section>
  );
}
