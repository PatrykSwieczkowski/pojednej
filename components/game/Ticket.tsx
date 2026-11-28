"use client";

import type { ReactNode } from "react";
import { MAX_ATTEMPTS, type Attempt, type GameStatus } from "@/lib/game";
import { RightIcon, SkipIcon, WrongIcon } from "../icons";

export function AttemptMark({ attempt }: { attempt: Attempt }) {
  if (attempt.kind === "wrong")
    return (
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#b3261e] text-white">
        <WrongIcon size={16} />
        <span className="sr-only">Źle:</span>
      </span>
    );
  if (attempt.kind === "skip")
    return (
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ticket-ink/15 text-ticket-ink">
        <SkipIcon size={16} />
        <span className="sr-only">Pominięte</span>
      </span>
    );
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#1d7a45] text-white">
      <RightIcon size={16} />
      <span className="sr-only">Dobrze:</span>
    </span>
  );
}

export function Ticket({
  show,
  number,
  dateLabel,
  attempts,
  status,
  footer,
  endedLabel,
}: {
  show: string;
  number: number;
  dateLabel: string;
  attempts: Attempt[];
  status: GameStatus;
  footer?: ReactNode;
  endedLabel: string;
}) {
  return (
    <section
      aria-label={`Bilet: ${show} numer ${number}`}
      className="ticket-notch relative overflow-hidden rounded-[14px] bg-ticket text-ticket-ink shadow-(--shadow)"
    >
      <div className="flex min-h-[4.25rem] flex-wrap items-end justify-between gap-x-3 gap-y-1.5 px-5 pt-4 pb-3">
        <p className="font-display text-[2.25rem] leading-[0.9] font-black tracking-[-0.01em] whitespace-nowrap sm:text-[2.5rem]">
          {show} <span className="tabular">#{number}</span>
        </p>
        {status === "playing" ? (
          <p className="pb-1 text-right text-sm text-ticket-soft">{dateLabel}</p>
        ) : (
          <p
            aria-hidden="true"
            className={`animate-stamp shrink-0 rounded-md border-[3px] px-2 py-0.5 font-display text-xl leading-tight font-black whitespace-nowrap ${
              status === "won" ? "border-[#1d7a45] text-[#1d7a45]" : "border-[#b3261e] text-[#b3261e]"
            }`}
          >
            {status === "won" ? "WYGRANA" : endedLabel}
          </p>
        )}
      </div>
      <div className="perforation" aria-hidden="true" />
      <ol className="px-5 pt-2 pb-3">
        {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
          const attempt = attempts[index];
          return (
            <li
              key={index}
              className={`flex min-h-10 items-center gap-3 border-b border-dashed border-ticket-ink/20 py-1.5 last:border-b-0 ${
                attempt ? "animate-row" : ""
              }`}
            >
              <span className="tabular w-14 shrink-0 font-display text-lg font-bold text-ticket-soft">
                Rząd {index + 1}
              </span>
              {attempt ? (
                <>
                  <AttemptMark attempt={attempt} />
                  <span className={`min-w-0 truncate ${attempt.kind === "correct" ? "font-bold" : ""}`}>
                    {attempt.kind === "skip" ? "pominięte" : attempt.label}
                  </span>
                </>
              ) : (
                <span className="text-sm text-ticket-soft">wolne miejsce</span>
              )}
            </li>
          );
        })}
      </ol>
      {footer && (
        <>
          <div className="perforation" aria-hidden="true" />
          <div className="px-5 pt-2 pb-4">{footer}</div>
        </>
      )}
    </section>
  );
}
