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
      <div className="relative mx-auto w-fit max-w-full -rotate-1 bg-[#f6f1e4] px-4 pt-3 pb-2 text-ticket-ink shadow-[0_6px_10px_-4px_rgb(0_0_0/0.5)]">
        <Pin />
        <p className="font-display text-[2rem] leading-none font-black whitespace-nowrap">
          {show} <span className="tabular">#{number}</span>
        </p>
        <p className="mt-0.5 text-xs text-ticket-soft">{dateLabel}</p>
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
      <ol className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3.5">
        {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
          const attempt = attempts[index];
          return (
            <li
              key={index}
              style={{ rotate: `${TILTS[index]}deg` }}
              className={`relative flex min-h-[3.75rem] flex-col justify-between px-2.5 pt-2.5 pb-2 text-ticket-ink ${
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
                <span className="mt-1 flex items-center gap-1.5 text-sm leading-tight">
                  <AttemptMark attempt={attempt} />
                  <span className={`line-clamp-2 min-w-0 ${attempt.kind === "correct" ? "font-bold" : ""}`}>
                    {attempt.kind === "skip" ? "pominięte" : attempt.label}
                  </span>
                </span>
              ) : (
                <span className="text-xs text-[#3d2412]">wolne miejsce</span>
              )}
            </li>
          );
        })}
      </ol>
      {footer && (
        <div className="relative mt-4 bg-[#f6f1e4] px-3 py-2 text-ticket-ink shadow-[0_5px_8px_-3px_rgb(0_0_0/0.5)]">
          <Pin color="#2b6cb0" />
          {footer}
        </div>
      )}
    </section>
  );
}
