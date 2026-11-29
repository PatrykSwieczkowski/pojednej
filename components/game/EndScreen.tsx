"use client";

import { useQuery } from "convex/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import { formatCountdown, formatPolishDate, nextWarsawMidnight, puzzleNumber, warsawDate } from "@/lib/date";
import { FEATURES } from "@/lib/features";
import { MAX_ATTEMPTS, type Attempt, type GameStatus } from "@/lib/game";
import { useNativeShare, useNow } from "@/lib/hooks";
import { MODES } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { playedState } from "@/lib/storage";
import { CloseIcon } from "../icons";
import type { PuzzleResult } from "./ResultPanel";

const PAPER: Record<Mode, string> = {
  movies: "bg-ticket text-ticket-ink",
  games: "bg-[#f4dc63] text-[#3a2a0c]",
  music: "bg-[#efe3c8] text-[#2e1c06]",
};

const SQUARE: Record<Attempt["kind"], string> = {
  wrong: "bg-[#b3261e]",
  skip: "bg-current opacity-35",
  correct: "bg-[#1d7a45]",
};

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

function Countdown() {
  const now = useNow();
  const left = Math.max(0, nextWarsawMidnight(now).getTime() - now.getTime());
  return (
    <p className="flex items-baseline gap-2 text-sm opacity-75 sm:text-base">
      Nowe za
      <span className="tabular font-display text-lg font-bold sm:text-2xl" role="timer">
        {formatCountdown(left)}
      </span>
    </p>
  );
}

export function EndScreen({
  mode,
  date,
  archive,
  status,
  attempts,
  result,
  share,
  streak,
  next,
  onClose,
}: {
  mode: Mode;
  date: string;
  archive: boolean;
  status: Exclude<GameStatus, "playing">;
  attempts: Attempt[];
  result: PuzzleResult | null | undefined;
  share: string;
  streak: number;
  next?: { href: string; label: string };
  onClose: () => void;
}) {
  const copy = MODES[mode];
  const native = useNativeShare() && FEATURES.nativeShare;
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const dialog = useRef<HTMLDialogElement>(null);
  const primary = useRef<HTMLAnchorElement>(null);
  const titleId = useId();
  const past = useQuery(api.game.archive, { mode });
  const today = warsawDate();
  const waiting = (past ?? []).filter((row) => row.date !== date && row.date !== today && !playedState(mode, row.date));
  const nextArchive = waiting[0];
  const won = status === "won";

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    const id = window.setTimeout(() => primary.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, []);

  const sendResult = async () => {
    if (native) {
      try {
        await navigator.share({ text: share });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(share);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
    window.setTimeout(() => setCopied("idle"), 2400);
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="end-sheet"
    >
      <h2 id={titleId} className="sr-only">
        {won ? "Brawo!" : "Tym razem nie wyszło"}
      </h2>
      <div className={`relative overflow-hidden rounded-[18px] shadow-(--shadow) ${PAPER[mode]}`}>
        <div className="relative px-5 pt-4 pb-5 sm:px-8 sm:pt-6 sm:pb-7">
          <div className="flex items-start justify-between gap-3">
            <p className="font-display text-[1.75rem] leading-none font-black sm:text-4xl">
              {copy.show} <span className="tabular">#{puzzleNumber(date)}</span>
              <span className="ml-2 font-sans text-xs font-normal opacity-70 sm:text-sm">{formatPolishDate(date)}</span>
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Wróć do zagadki"
              title="Wróć do zagadki"
              className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-full opacity-70 transition-opacity hover:opacity-100"
            >
              <CloseIcon size={20} />
            </button>
          </div>

          <div className="mt-4 flex items-end gap-4 sm:mt-6 sm:gap-6">
            <div className="relative aspect-[2/3] w-20 shrink-0 overflow-hidden rounded-md bg-black/15 shadow-sm sm:w-28 [@media(max-height:700px)]:w-16">
              {result?.poster && (
                <Image
                  src={result.poster.url}
                  alt={`Plakat: ${result.title}`}
                  fill
                  sizes="112px"
                  unoptimized={result.poster.svg}
                  className="object-cover"
                />
              )}
            </div>
            <div className="min-w-0 pb-0.5">
              <p className="text-sm opacity-75 sm:text-base">
                {won ? `Trafione w ${attempts.length}. próbie` : "Odpowiedź to"}
              </p>
              <p className="font-display text-[2.5rem] leading-[0.92] font-black sm:text-[3.5rem]">
                {result?.title ?? "Odsłaniam tytuł"}
              </p>
              {result && <p className="tabular mt-1 text-sm opacity-75 sm:text-base">{result.year}</p>}
            </div>
          </div>

          <p
            aria-hidden="true"
            className={`animate-stamp absolute right-5 -bottom-4 z-10 rotate-[-7deg] rounded-md border-[3px] px-2 py-0.5 font-display text-lg leading-tight sm:right-8 sm:-bottom-5 sm:px-3 sm:text-2xl font-black whitespace-nowrap ${PAPER[mode].split(" ")[0]} ${
              won ? "border-[#14582f] text-[#14582f]" : "border-[#8c1d17] text-[#8c1d17]"
            }`}
          >
            {won ? "WYGRANA" : copy.ended}
          </p>

          <div className="mt-4 flex items-center gap-4 sm:mt-6">
            <p
              role="img"
              aria-label={`Twój wynik: ${won ? `${attempts.length} z ${MAX_ATTEMPTS}` : "bez trafienia"}`}
              className="flex gap-1.5 sm:gap-2"
            >
              {Array.from({ length: MAX_ATTEMPTS }, (_, index) => (
                <span
                  key={index}
                  aria-hidden="true"
                  className={`size-5 rounded-[4px] sm:size-6 ${attempts[index] ? SQUARE[attempts[index].kind] : "border-2 border-current opacity-25"}`}
                />
              ))}
            </p>
            {!archive && streak > 0 && <p className="text-sm font-bold sm:text-base">Seria: {days(streak)}</p>}
          </div>
        </div>

        <div aria-hidden="true" className="mx-5 border-t-2 border-dashed border-current opacity-25 sm:mx-8" />

        <nav aria-label="Co dalej" className="space-y-3 px-5 pt-6 pb-5 sm:px-8 sm:pt-8 sm:pb-7">
          {next && (
            <Link
              ref={primary}
              href={next.href}
              className="flex h-13 items-center justify-center rounded-full bg-[#1c1016] font-display text-[1.375rem] font-bold sm:h-15 sm:text-2xl text-[#f4ece4] no-underline transition-transform hover:-translate-y-0.5"
            >
              Zagraj teraz: {next.label}
            </Link>
          )}
          <Link
            ref={next ? undefined : primary}
            href={nextArchive && archive ? `/archive/${mode}/${nextArchive.number}` : `/archive/${mode}`}
            className={`flex min-h-13 flex-col items-center justify-center rounded-2xl px-4 py-2 text-center sm:min-h-15 no-underline transition-transform hover:-translate-y-0.5 ${
              next ? "border-2 border-current/30" : "bg-[#1c1016] text-[#f4ece4]"
            }`}
          >
            <span className="font-display text-xl leading-tight font-bold sm:text-2xl">
              {archive && nextArchive ? `Następna z archiwum: #${nextArchive.number}` : "Nadrób zaległe w archiwum"}
            </span>
            {past !== undefined && (
              <span className="text-sm opacity-75">
                {waiting.length ? waitingLabel(waiting.length) : "Wszystkie wcześniejsze zagadki masz za sobą"}
              </span>
            )}
          </Link>
          {!next && !archive && (
            <Link
              href="/"
              className="block text-center font-display text-base font-bold underline-offset-2 hover:underline"
            >
              Wróć do wszystkich zagadek
            </Link>
          )}
          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={sendResult}
              className="font-display text-lg font-bold underline decoration-2 underline-offset-4 sm:text-xl"
            >
              {copied === "done"
                ? "Skopiowano"
                : copied === "failed"
                  ? "Nie udało się skopiować"
                  : native
                    ? "Udostępnij wynik"
                    : "Kopiuj wynik"}
            </button>
            {!archive && <Countdown />}
          </div>
        </nav>
      </div>
    </dialog>
  );
}
