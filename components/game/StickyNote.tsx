"use client";

import type { ReactNode } from "react";
import { MAX_ATTEMPTS, type Attempt, type GameStatus } from "@/lib/game";
import { AttemptMark } from "./Ticket";
import { useLocale } from "@/lib/i18n";

export function StickyNote({
  show,
  number,
  dateLabel,
  attempts,
  status,
  endedLabel,
  footer,
}: {
  show: string;
  number: number;
  dateLabel: string;
  attempts: Attempt[];
  status: GameStatus;
  endedLabel: string;
  footer?: ReactNode;
}) {
  const locale = useLocale();
  return (
    <section
      aria-label={`${locale === "en" ? "Note" : "Karteczka"}: ${show} ${locale === "en" ? "number" : "numer"} ${number}`}
      className="sticky-note"
    >
      <div className="sticky-note-head">
        <p className="font-display leading-none font-black whitespace-nowrap">
          {show} <span className="tabular">#{number}</span>
        </p>
        {status === "playing" && <p className="board-date sticky-note-date">{dateLabel}</p>}
      </div>
      {status !== "playing" && (
        <p
          aria-hidden="true"
          className={`sticky-note-stamp animate-stamp rounded-md border-[3px] bg-[#f7df5c] font-display leading-tight font-black whitespace-nowrap ${
            status === "won" ? "border-[#14582f] text-[#14582f]" : "border-[#8c1d17] text-[#8c1d17]"
          }`}
        >
          {status === "won" ? (locale === "en" ? "WON" : "WYGRANA") : endedLabel}
        </p>
      )}
      <ol>
        {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
          const attempt = attempts[index];
          return (
            <li key={index} className={attempt ? "animate-row" : undefined}>
              <span className="tabular sticky-note-number font-display font-bold">{index + 1}.</span>
              {attempt ? (
                <>
                  <AttemptMark attempt={attempt} />
                  <span className={`min-w-0 truncate ${attempt.kind === "correct" ? "font-bold" : ""}`}>
                    {attempt.kind === "skip" ? (locale === "en" ? "skipped" : "pominięte") : attempt.label}
                  </span>
                </>
              ) : (
                <span className="sr-only">{locale === "en" ? "empty" : "jeszcze wolna"}</span>
              )}
            </li>
          );
        })}
      </ol>
      {footer && <div className="sticky-note-foot">{footer}</div>}
    </section>
  );
}
