"use client";

import { useQuery } from "convex/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import { formatCountdown, nextWarsawMidnight } from "@/lib/date";
import { MAX_ATTEMPTS, type Attempt, type GameStatus } from "@/lib/game";
import { useNativeShare, useNow } from "@/lib/hooks";
import type { Mode } from "@/lib/search";
import { playedState } from "@/lib/storage";
import { Modal } from "../modals/Modal";
import type { PuzzleResult } from "./ResultPanel";

const SQUARE: Record<Attempt["kind"], string> = {
  wrong: "bg-wrong",
  skip: "bg-text-soft/50",
  correct: "bg-correct",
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
    <p className="flex items-baseline justify-center gap-2 text-sm text-text-soft">
      Nowe zagadki za
      <span className="tabular font-display text-xl font-bold text-text" role="timer">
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
  const native = useNativeShare();
  const [copied, setCopied] = useState(false);
  const primary = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => primary.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, []);
  const past = useQuery(api.game.archive, { mode });
  const waiting = (past ?? []).filter((row) => row.date !== date && !playedState(mode, row.date));
  const nextArchive = waiting[0];
  const won = status === "won";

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
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Modal open title={won ? "Brawo!" : "Tym razem nie wyszło"} onClose={onClose}>
      <div data-mode={mode} className="space-y-5 [@media(max-height:720px)]:space-y-3">
        <div className="flex items-center gap-4">
          <div className="relative aspect-[2/3] w-20 shrink-0 overflow-hidden rounded-lg bg-ground [@media(max-height:720px)]:w-14">
            {result?.poster && (
              <Image
                src={result.poster.url}
                alt={`Plakat: ${result.title}`}
                fill
                sizes="80px"
                unoptimized={result.poster.svg}
                className="object-cover"
              />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm text-text-soft">{won ? `Trafione w ${attempts.length}. próbie` : "Odpowiedź to"}</p>
            <p className="font-display text-[2rem] leading-none font-black">{result?.title ?? "Odsłaniam tytuł"}</p>
            {result && <p className="tabular mt-1 text-sm text-text-soft">{result.year}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p
              aria-label={`Twój wynik: ${won ? `${attempts.length} z ${MAX_ATTEMPTS}` : "bez trafienia"}`}
              className="flex gap-1.5"
            >
              {Array.from({ length: MAX_ATTEMPTS }, (_, index) => (
                <span
                  key={index}
                  aria-hidden="true"
                  className={`size-5 rounded-[4px] ${attempts[index] ? SQUARE[attempts[index].kind] : "bg-line"}`}
                />
              ))}
            </p>
            {!archive && streak > 0 && <p className="mt-1.5 text-sm text-text-soft">Seria: {days(streak)}</p>}
          </div>
          <button
            type="button"
            onClick={sendResult}
            className="inline-flex h-11 items-center rounded-full border-2 border-line px-5 font-display text-lg font-bold transition-colors hover:border-text-soft"
          >
            {copied ? "Skopiowano" : native ? "Udostępnij wynik" : "Kopiuj wynik"}
          </button>
        </div>

        <nav aria-label="Co dalej" className="space-y-2">
          {next && (
            <Link
              href={next.href}
              ref={primary}
              className="flex h-12 items-center justify-center rounded-full bg-accent font-display text-xl font-bold text-accent-ink no-underline transition-[filter] hover:brightness-110"
            >
              Zagraj teraz: {next.label}
            </Link>
          )}
          <Link
            href={nextArchive && archive ? `/archive/${mode}/${nextArchive.number}` : `/archive/${mode}`}
            ref={next ? undefined : primary}
            className={`flex min-h-12 flex-col items-center justify-center rounded-2xl px-4 py-2 text-center no-underline transition-colors ${
              next
                ? "border-2 border-line hover:border-text-soft"
                : "bg-accent text-accent-ink transition-[filter] hover:brightness-110"
            }`}
          >
            <span className="font-display text-xl font-bold">
              {archive && nextArchive ? `Następna z archiwum: #${nextArchive.number}` : "Nadrób zaległe w archiwum"}
            </span>
            {past !== undefined && (
              <span className={`text-sm ${next ? "text-text-soft" : ""}`}>
                {waiting.length ? waitingLabel(waiting.length) : "Wszystkie wcześniejsze zagadki masz za sobą"}
              </span>
            )}
          </Link>
          {!next && !archive && (
            <Link
              href="/"
              className="flex h-11 items-center justify-center font-display text-lg font-bold text-text-soft no-underline hover:text-text"
            >
              Wróć do wszystkich zagadek
            </Link>
          )}
        </nav>

        {!archive && <Countdown />}

        <button
          type="button"
          onClick={onClose}
          className="h-10 w-full rounded-full font-display text-lg font-bold text-text-soft transition-colors hover:text-text"
        >
          Wróć do zagadki
        </button>
      </div>
    </Modal>
  );
}
