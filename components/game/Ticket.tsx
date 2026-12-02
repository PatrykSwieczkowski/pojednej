"use client";

import type { ReactNode } from "react";
import { MAX_ATTEMPTS, type Attempt, type GameStatus } from "@/lib/game";
import { RightIcon, SkipIcon, WrongIcon } from "../icons";
import { useLocale } from "@/lib/i18n";

export function AttemptMark({ attempt }: { attempt: Attempt }) {
  const locale = useLocale();
  if (attempt.kind === "wrong")
    return (
      <span className="attempt-mark grid size-5 shrink-0 place-items-center rounded-full lg:size-7 bg-[#b3261e] text-white">
        <WrongIcon size={16} />
        <span className="sr-only">{locale === "en" ? "Incorrect:" : "Źle:"}</span>
      </span>
    );
  if (attempt.kind === "skip")
    return (
      <span
        data-kind="skip"
        className="attempt-mark grid size-5 shrink-0 place-items-center rounded-full lg:size-7 bg-ticket-ink/15 text-ticket-ink"
      >
        <SkipIcon size={16} />
        <span className="sr-only">{locale === "en" ? "Skipped" : "Pominięte"}</span>
      </span>
    );
  return (
    <span className="attempt-mark grid size-5 shrink-0 place-items-center rounded-full lg:size-7 bg-[#1d7a45] text-white">
      <RightIcon size={16} />
      <span className="sr-only">{locale === "en" ? "Correct:" : "Dobrze:"}</span>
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
  const locale = useLocale();
  return (
    <section
      aria-label={`${locale === "en" ? "Ticket" : "Bilet"}: ${show} ${locale === "en" ? "number" : "numer"} ${number}`}
      className="ticket-notch relative overflow-hidden rounded-[14px] bg-ticket text-ticket-ink shadow-(--shadow)"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1 px-4 pt-2.5 pb-2 lg:min-h-[4.25rem] lg:gap-y-1.5 lg:px-5 lg:pt-4 lg:pb-3">
        <p className="font-display text-[1.75rem] leading-[0.9] font-black tracking-[-0.01em] whitespace-nowrap lg:text-[2.5rem]">
          {show} <span className="tabular">#{number}</span>
        </p>
        {status === "playing" ? (
          <p className="board-date pb-0.5 text-right text-xs text-ticket-soft lg:pb-1 lg:text-sm">{dateLabel}</p>
        ) : (
          <p
            aria-hidden="true"
            className={`animate-stamp shrink-0 rounded-md border-[3px] px-2 py-0.5 font-display text-base leading-tight lg:text-xl font-black whitespace-nowrap ${
              status === "won" ? "border-[#14582f] text-[#14582f]" : "border-[#8c1d17] text-[#8c1d17]"
            }`}
          >
            {status === "won" ? (locale === "en" ? "WON" : "WYGRANA") : endedLabel}
          </p>
        )}
      </div>
      <div className="perforation" aria-hidden="true" />
      <ol className="grid grid-cols-3 gap-x-2 px-3 pt-1 pb-1.5 lg:block lg:px-5 lg:pt-2 lg:pb-3">
        {Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
          const attempt = attempts[index];
          return (
            <li
              key={index}
              className={`flex min-h-11 min-w-0 flex-col justify-center gap-0.5 border-b border-dashed border-ticket-ink/20 py-1 lg:min-h-10 lg:flex-row lg:items-center lg:justify-start lg:gap-3 lg:py-1.5 lg:last:border-b-0 ${
                attempt ? "animate-row" : ""
              }`}
            >
              <span className="tabular shrink-0 font-display text-sm font-bold text-ticket-soft lg:w-14 lg:text-lg">
                {locale === "en" ? `Row ${index + 1}` : `Rząd ${index + 1}`}
              </span>
              {attempt ? (
                <span className="flex min-w-0 items-center gap-1.5 text-xs lg:gap-3 lg:text-base">
                  <AttemptMark attempt={attempt} />
                  <span className={`min-w-0 truncate ${attempt.kind === "correct" ? "font-bold" : ""}`}>
                    {attempt.kind === "skip" ? (locale === "en" ? "skipped" : "pominięte") : attempt.label}
                  </span>
                </span>
              ) : (
                <span className="text-xs text-ticket-soft lg:text-sm">
                  {locale === "en" ? "empty slot" : "wolne miejsce"}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {footer && (
        <div className="max-lg:hidden">
          <div className="perforation" aria-hidden="true" />
          <div className="px-5 pt-2 pb-4">{footer}</div>
        </div>
      )}
    </section>
  );
}
