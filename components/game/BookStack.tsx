"use client";

import { MAX_ATTEMPTS, type Attempt, type GameStatus } from "@/lib/game";
import { AttemptMark } from "./Ticket";
import { useLocale } from "@/lib/i18n";

const CROP = { y: 106, height: 150 };
const BOOKS = [
  [109, 121],
  [122, 136],
  [138, 155],
  [157, 176],
  [178, 192],
  [194, 212],
  [215, 233],
  [236, 252],
];
const LIGHT_SPINES = new Set([1, 3]);

function place(index: number) {
  const [top, bottom] = BOOKS[index];
  return {
    top: `${((top - CROP.y) / CROP.height) * 100}%`,
    height: `${((bottom - top + 1) / CROP.height) * 100}%`,
  };
}

function spine(index: number) {
  return {
    style: place(index),
    "data-tone": LIGHT_SPINES.has(index) ? "dark" : undefined,
  };
}

function shortLabel(label: string) {
  return label.replace(/\s*\([^()]*\)$/, "");
}

export function BookStack({
  show,
  number,
  dateLabel,
  attempts,
  status,
  endedLabel,
}: {
  show: string;
  number: number;
  dateLabel: string;
  attempts: Attempt[];
  status: GameStatus;
  endedLabel: string;
}) {
  const locale = useLocale();
  return (
    <section
      aria-label={`${locale === "en" ? "Book stack" : "Stos książek"}: ${show} ${locale === "en" ? "number" : "numer"} ${number}`}
      className="book-stack"
    >
      <p {...spine(0)} className="book-spine book-stack-head font-display font-black whitespace-nowrap">
        {show} <span className="tabular">#{number}</span>
      </p>
      {status !== "playing" && (
        <p
          aria-hidden="true"
          className={`book-stack-stamp animate-stamp rounded-md border-[3px] bg-[#f7df5c] font-display leading-tight font-black whitespace-nowrap ${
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
            <li
              key={index}
              {...spine(index + 1)}
              title={attempt && attempt.kind !== "skip" ? attempt.label : undefined}
              className={`book-spine ${attempt ? "animate-row" : ""}`}
            >
              <span className="tabular book-stack-number font-display font-bold">{index + 1}.</span>
              {attempt ? (
                <>
                  <AttemptMark attempt={attempt} />
                  <span className={`min-w-0 truncate ${attempt.kind === "correct" ? "font-bold" : ""}`}>
                    {attempt.kind === "skip" ? "pominięte" : shortLabel(attempt.label)}
                    {attempt.kind !== "skip" && shortLabel(attempt.label) !== attempt.label && (
                      <span className="sr-only">{attempt.label.slice(shortLabel(attempt.label).length)}</span>
                    )}
                  </span>
                </>
              ) : (
                <span className="sr-only">{locale === "en" ? "empty" : "jeszcze wolna"}</span>
              )}
            </li>
          );
        })}
      </ol>
      {status === "playing" && (
        <p {...spine(7)} className="book-spine book-stack-date">
          {dateLabel}
        </p>
      )}
    </section>
  );
}
