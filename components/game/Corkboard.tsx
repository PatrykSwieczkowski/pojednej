"use client";

import type { ReactNode } from "react";
import { MAX_ATTEMPTS, type Attempt, type GameStatus } from "@/lib/game";
import { AttemptMark } from "./Ticket";

const TILTS = [-2.2, 1.6, 1.1, -1.4, -0.8, 2];

function Pin({ color = "#d8342c" }: { color?: string }) {
  return (
    <span
      aria-hidden="true"
      className="absolute -top-1.5 left-1/2 size-3.5 -translate-x-1/2 rounded-full shadow-[0_2px_2px_rgb(0_0_0/0.45)]"
      style={{ background: `radial-gradient(circle at 35% 35%, #fff8 0 18%, ${color} 22%)` }}
    />
  );
}

export function Corkboard({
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
    <section aria-label={`Tablica: ${show} numer ${number}`} className="corkboard">
      <div className="index-card relative mx-auto w-fit max-w-full -rotate-1 px-3 pt-3 pb-1.5 text-[#3a2312] lg:px-4 lg:pt-3.5 lg:pb-2 shadow-[0_6px_10px_-4px_rgb(0_0_0/0.5)]">
        <Pin />
        <p className="font-display text-[1.5rem] leading-none font-black whitespace-nowrap lg:text-[1.875rem]">
          {show} <span className="tabular">#{number}</span>
        </p>
        <p className="board-date mt-1 text-xs text-[#6b4a2c]">{dateLabel}</p>
        {status !== "playing" && (
          <p
            aria-hidden="true"
            className={`animate-stamp absolute -right-6 -bottom-4 rotate-6 rounded-sm px-2 py-0.5 font-display text-lg leading-tight font-black whitespace-nowrap text-white shadow-[0_3px_5px_rgb(0_0_0/0.4)] ${
              status === "won" ? "bg-[#1d7a45]" : "bg-[#b3261e]"
            }`}
          >
            {status === "won" ? "WYGRANA" : endedLabel}
          </p>
        )}
      </div>
      <ol className="mt-3.5 grid grid-cols-3 gap-x-2 gap-y-2.5 lg:mt-5 lg:grid-cols-2 lg:gap-x-3 lg:gap-y-3.5">
        {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
          const attempt = attempts[index];
          return (
            <li
              key={index}
              style={{ rotate: `${TILTS[index]}deg` }}
              className={`relative flex min-h-[2.9rem] min-w-0 flex-col justify-between px-2 pt-2 pb-1.5 text-ticket-ink lg:min-h-[3.75rem] lg:px-2.5 lg:pt-2.5 lg:pb-2 ${
                attempt
                  ? "animate-row bg-[#f7e27a] shadow-[0_5px_8px_-3px_rgb(0_0_0/0.5)]"
                  : "border-2 border-dashed border-[#5b3a1e]/45"
              }`}
            >
              {attempt && <Pin color={attempt.kind === "correct" ? "#1d7a45" : "#d8342c"} />}
              <span className={`font-display text-sm font-bold ${attempt ? "text-ticket-soft" : "text-[#3d2412]"}`}>
                Próba {index + 1}
              </span>
              {attempt ? (
                <span className="mt-1 flex min-w-0 items-center gap-1.5 text-xs leading-tight lg:text-sm">
                  <AttemptMark attempt={attempt} />
                  <span
                    className={`line-clamp-1 min-w-0 lg:line-clamp-2 ${attempt.kind === "correct" ? "font-bold" : ""}`}
                  >
                    {attempt.kind === "skip" ? "pominięte" : attempt.label}
                  </span>
                </span>
              ) : (
                <span className="sr-only">jeszcze wolna</span>
              )}
            </li>
          );
        })}
      </ol>
      {footer && (
        <div className="index-card relative mt-4 px-3 py-2 text-[#3a2312] shadow-[0_5px_8px_-3px_rgb(0_0_0/0.5)] max-lg:hidden">
          <Pin color="#2b6cb0" />
          {footer}
        </div>
      )}
    </section>
  );
}
