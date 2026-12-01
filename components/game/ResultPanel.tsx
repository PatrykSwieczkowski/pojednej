"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { FEATURES } from "@/lib/features";
import type { GameStatus } from "@/lib/game";
import { useNativeShare } from "@/lib/hooks";
import { CopyIcon, RightIcon, ShareIcon, StatsIcon } from "../icons";
import type { Frame } from "./FrameStage";
import { OthersChart, type Distribution } from "./OthersChart";

export type PuzzleResult = {
  title: string;
  originalTitle?: string;
  year: number;
  platform?: string;
  artist?: string;
  poster: Frame | null;
  source?: { label: string; url: string } | null;
};

export function ResultPanel({
  result,
  status,
  attemptsUsed,
  share,
  onStats,
  extra,
  others,
  next,
}: {
  result: PuzzleResult | null | undefined;
  status: GameStatus;
  attemptsUsed: number;
  share: string;
  onStats?: () => void;
  extra?: ReactNode;
  others?: Distribution | null;
  next?: { href: string; label: string };
}) {
  const [copied, setCopied] = useState(false);

  const native = useNativeShare() && FEATURES.nativeShare;

  const copy = async () => {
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
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const heading = status === "won" ? `Trafione w ${attemptsUsed}. próbie` : "Tym razem się nie udało";
  const meta = result
    ? [result.artist, result.year, result.originalTitle !== result.title ? result.originalTitle : null, result.platform]
        .filter(Boolean)
        .join(", ")
    : "";

  return (
    <section aria-live="polite">
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-md bg-raised sm:w-16">
          {result?.poster && (
            <Image
              src={result.poster.url}
              alt={`Plakat: ${result.title}`}
              fill
              sizes="64px"
              unoptimized={result.poster.svg}
              className="object-cover"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-text-soft sm:text-sm">{heading}</p>
          {result ? (
            <>
              <h2 className="truncate font-display text-[1.75rem] leading-none font-black tracking-[-0.01em] sm:text-[2.125rem]">
                {result.title}
              </h2>
              <p className="tabular mt-0.5 truncate text-xs text-text-soft sm:text-sm">{meta}</p>
            </>
          ) : (
            <p className="mt-1 font-display text-2xl font-bold" role="status">
              Odsłaniam tytuł
            </p>
          )}
          {result?.source && (
            <p className="mt-0.5 truncate text-xs text-text-soft">
              Fabuła:{" "}
              <a
                href={result.source.url}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2 hover:text-text"
              >
                {result.source.label}
              </a>
              , licencja{" "}
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/deed.pl"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2 hover:text-text"
              >
                CC BY-SA
              </a>
            </p>
          )}
          {extra && <div className="mt-0.5">{extra}</div>}
          {next && (
            <Link
              href={next.href}
              className="mt-0.5 inline-block text-sm font-bold text-accent underline-offset-2 hover:underline"
            >
              Następna zagadka: {next.label}
            </Link>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? "Skopiowano" : native ? "Udostępnij wynik" : "Kopiuj wynik"}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-4 font-display text-lg font-bold text-accent-ink transition-[filter] hover:brightness-110"
          >
            {copied ? <RightIcon size={18} /> : native ? <ShareIcon size={18} /> : <CopyIcon size={18} />}
            {copied ? (
              "Skopiowano"
            ) : native ? (
              <span className="max-[419px]:sr-only">Udostępnij</span>
            ) : (
              <>
                Kopiuj<span className="max-[419px]:sr-only"> wynik</span>
              </>
            )}
          </button>
          {onStats && (
            <button
              type="button"
              onClick={onStats}
              aria-label="Statystyki"
              title="Statystyki"
              className="hidden size-11 place-items-center rounded-full border-2 border-line text-text-soft transition-colors hover:border-text-soft hover:text-text sm:grid"
            >
              <StatsIcon size={20} />
            </button>
          )}
        </div>
      </div>
      {others && <OthersChart distribution={others} mine={status === "won" ? attemptsUsed - 1 : 6} />}
    </section>
  );
}
