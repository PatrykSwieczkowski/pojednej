"use client";

import { VT323 } from "next/font/google";
import Link from "next/link";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import { formatCountdown, nextWarsawMidnight } from "@/lib/date";
import { MAX_ATTEMPTS, type Attempt } from "@/lib/game";
import { useNow } from "@/lib/hooks";
import { Squares, days, useEnding, type EndingProps } from "./Ending";

const pixel = VT323({ subsets: ["latin", "latin-ext"], weight: "400", display: "swap" });

function moveFocus(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>("a, button")];
  const index = items.indexOf(document.activeElement as HTMLElement);
  const next = items[(index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length];
  if (!next) return;
  event.preventDefault();
  next.focus();
}

function Countdown({ label }: { label: string }) {
  const now = useNow();
  const left = Math.max(0, nextWarsawMidnight(now).getTime() - now.getTime());
  return (
    <p className="ge-countdown">
      {label}{" "}
      <span className="tabular" role="timer">
        {formatCountdown(left)}
      </span>
    </p>
  );
}

const SQUARE = (kind?: Attempt["kind"]) => `ge-square ${kind ? `is-${kind}` : ""}`;

function Menu({
  primaryRef,
  next,
  archiveLabel,
  archiveHref,
  onClose,
  className,
  children,
}: {
  primaryRef: RefObject<HTMLAnchorElement | null>;
  next?: EndingProps["next"];
  archiveLabel: string;
  archiveHref: string;
  onClose: () => void;
  className: string;
  children?: ReactNode;
}) {
  return (
    <nav aria-label="Co dalej" className={className} onKeyDown={moveFocus}>
      {next && (
        <Link ref={primaryRef} href={next.href} className="ge-option">
          Graj dalej: {next.label}
        </Link>
      )}
      {children}
      <Link ref={next ? undefined : primaryRef} href={archiveHref} className="ge-option">
        {archiveLabel}
      </Link>
      <button type="button" onClick={onClose} aria-label="Wróć do zagadki" className="ge-option">
        Wróć do zrzutów
      </button>
    </nav>
  );
}

function archiveOption(count: number | null, archive: boolean, label: string) {
  if (archive || count === null) return label;
  return count ? `Archiwum (czeka: ${count})` : "Archiwum";
}

export function ArcadeEnding(props: EndingProps) {
  const { primary, info } = useEnding(props);
  const { result, attempts, streak, archive, next, beat, onClose } = props;
  return (
    <section role="dialog" aria-labelledby={info.titleId} className={`ge-arcade ${pixel.className}`}>
      <div aria-hidden="true" className="ge-pixels">
        {Array.from({ length: 96 }, (_, index) => (
          <span key={index} style={{ animationDelay: `${((index * 37) % 96) * 9}ms` }} />
        ))}
      </div>
      <div aria-hidden="true" className="ge-arcade-bg" />
      <div className="ge-arcade-content">
        <h2 id={info.titleId} className="sr-only">
          {info.heading}
        </h2>
        <p aria-hidden="true" className={`ge-arcade-headline ${info.won ? "" : "is-over"}`}>
          {info.won ? "Poziom ukończony" : "Game over"}
        </p>
        <p className="ge-arcade-title">{result?.title ?? "Wczytywanie"}</p>
        {result && <p className="ge-arcade-year">{result.year}</p>}
        <dl className="ge-arcade-stats">
          <div>
            <dt>Próba</dt>
            <dd>{info.won ? `${attempts.length} / ${MAX_ATTEMPTS}` : `- / ${MAX_ATTEMPTS}`}</dd>
          </div>
          {!archive && streak > 0 && (
            <div>
              <dt>Seria</dt>
              <dd>{days(streak)}</dd>
            </div>
          )}
          {info.won && beat != null && (
            <div>
              <dt>Lepiej niż</dt>
              <dd>{beat}% graczy</dd>
            </div>
          )}
        </dl>
        <Squares attempts={attempts} label={info.score} className={SQUARE} />
        <Menu
          primaryRef={primary}
          next={next}
          archiveLabel={archiveOption(info.waitingCount, archive, info.archiveLabel)}
          archiveHref={info.archiveHref}
          onClose={onClose}
          className="ge-menu"
        />
        {!archive && <Countdown label="Continue?" />}
      </div>
    </section>
  );
}
