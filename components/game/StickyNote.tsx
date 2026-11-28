"use client";

import type { ReactNode } from "react";
import { MAX_ATTEMPTS, type Attempt, type GameStatus } from "@/lib/game";
import { AttemptMark } from "./Ticket";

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
  return (
    <section aria-label={`Karteczka: ${show} numer ${number}`} className="sticky-note">
      <div>
        <p className="font-display text-[1.5rem] leading-none font-black whitespace-nowrap lg:text-[1.75rem]">
          {show} <span className="tabular">#{number}</span>
        </p>
        <p className="board-date mt-1 text-xs text-[#6a5314]">{dateLabel}</p>
        {status !== "playing" && (
          <p
            aria-hidden="true"
            className={`animate-stamp absolute -top-2.5 -right-3 rotate-12 rounded-md border-[3px] bg-[#fbe98c] px-1.5 font-display text-sm leading-tight font-black whitespace-nowrap lg:text-base ${
              status === "won" ? "border-[#14582f] text-[#14582f]" : "border-[#8c1d17] text-[#8c1d17]"
            }`}
          >
            {status === "won" ? "WYGRANA" : endedLabel}
          </p>
        )}
      </div>
      <ol className="mt-2 grid grid-cols-2 gap-x-3 lg:mt-2.5 lg:grid-cols-1">
        {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
          const attempt = attempts[index];
          return (
            <li
              key={index}
              className={`flex min-h-8 min-w-0 items-center gap-1.5 border-b border-[#3a2a0c]/20 text-xs lg:min-h-9 lg:text-sm ${
                attempt ? "animate-row" : ""
              }`}
            >
              <span className="tabular w-4 shrink-0 font-display font-bold text-[#6a5314]">{index + 1}.</span>
              {attempt ? (
                <>
                  <AttemptMark attempt={attempt} />
                  <span className={`min-w-0 truncate ${attempt.kind === "correct" ? "font-bold" : ""}`}>
                    {attempt.kind === "skip" ? "pominięte" : attempt.label}
                  </span>
                </>
              ) : (
                <span className="sr-only">jeszcze wolna</span>
              )}
            </li>
          );
        })}
      </ol>
      {footer && <div className="mt-2.5 max-lg:hidden">{footer}</div>}
    </section>
  );
}
