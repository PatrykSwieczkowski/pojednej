"use client";

import Image from "next/image";
import { useState } from "react";
import type { GameStatus } from "@/lib/game";
import { CopyIcon, RightIcon, StatsIcon } from "../icons";
import type { Frame } from "./FrameStage";

export type PuzzleResult = {
  title: string;
  originalTitle?: string;
  year: number;
  platform?: string;
  poster: Frame | null;
};

export function ResultPanel({
  result,
  status,
  attemptsUsed,
  share,
  onStats,
}: {
  result: PuzzleResult | null | undefined;
  status: GameStatus;
  attemptsUsed: number;
  share: string;
  onStats?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(share);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const heading = status === "won" ? `Trafione w ${attemptsUsed}. próbie` : "Tym razem się nie udało";

  return (
    <section aria-live="polite" className="flex gap-4 sm:gap-5">
      <div className="relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-lg bg-raised shadow-(--shadow) sm:w-32">
        {result?.poster && (
          <Image
            src={result.poster.url}
            alt={`Plakat: ${result.title}`}
            fill
            sizes="128px"
            unoptimized={result.poster.svg}
            className="object-cover"
          />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-text-soft">{heading}</p>
        {result ? (
          <>
            <h2 className="font-display text-[2.75rem] leading-[0.92] font-black tracking-[-0.015em] text-balance sm:text-[3.5rem]">
              {result.title}
            </h2>
            <p className="tabular mt-1.5 text-text-soft">
              {[result.year, result.originalTitle !== result.title ? result.originalTitle : null, result.platform]
                .filter(Boolean)
                .join(", ")}
            </p>
          </>
        ) : (
          <p className="mt-2 font-display text-3xl font-bold" role="status">
            Odsłaniam tytuł
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={copy}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-accent px-5 font-display text-xl font-bold text-accent-ink transition-[filter] hover:brightness-110"
          >
            {copied ? <RightIcon size={20} /> : <CopyIcon size={20} />}
            {copied ? "Skopiowano" : "Kopiuj wynik"}
          </button>
          {onStats && (
            <button
              type="button"
              onClick={onStats}
              aria-label="Statystyki"
              title="Statystyki"
              className="grid size-12 place-items-center rounded-full border-2 border-line text-text-soft transition-colors hover:border-text-soft hover:text-text"
            >
              <StatsIcon size={20} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
