"use client";

import { VT323 } from "next/font/google";
import Link from "next/link";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import { formatCountdown, nextWarsawMidnight } from "@/lib/date";
import { MAX_ATTEMPTS, type Attempt } from "@/lib/game";
import { useNow } from "@/lib/hooks";
import { Squares, days, useEnding, type EndingProps } from "./Ending";
import { useLocale } from "@/lib/i18n";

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
  const locale = useLocale();
  return (
    <nav aria-label={locale === "en" ? "What's next" : "Co dalej"} className={className} onKeyDown={moveFocus}>
      {next && (
        <Link ref={primaryRef} href={next.href} className="ge-option">
          {locale === "en" ? "Play next: " : "Graj dalej: "}
          {next.label}
        </Link>
      )}
      {children}
      <Link ref={next ? undefined : primaryRef} href={archiveHref} className="ge-option">
        {archiveLabel}
      </Link>
      <button
        type="button"
        onClick={onClose}
        aria-label={locale === "en" ? "Back to puzzle" : "Wróć do zagadki"}
        className="ge-option"
      >
        {locale === "en" ? "Back to the game" : "Wróć do zrzutów"}
      </button>
    </nav>
  );
}

function archiveOption(count: number | null, archive: boolean, label: string, locale: "pl" | "en") {
  if (archive || count === null) return label;
  return locale === "en"
    ? count
      ? `Archive (${count} waiting)`
      : "Archive"
    : count
      ? `Archiwum (czeka: ${count})`
      : "Archiwum";
}

export function ArcadeEnding(props: EndingProps) {
  const locale = useLocale();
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
          {locale === "en" ? (info.won ? "Level complete" : "Game over") : info.won ? "Poziom ukończony" : "Game over"}
        </p>
        <p className="ge-arcade-title">{result?.title ?? (locale === "en" ? "Loading" : "Wczytywanie")}</p>
        {result && <p className="ge-arcade-year">{result.year}</p>}
        <dl className="ge-arcade-stats">
          <div>
            <dt>{locale === "en" ? "Attempts" : "Próba"}</dt>
            <dd>{info.won ? `${attempts.length} / ${MAX_ATTEMPTS}` : `- / ${MAX_ATTEMPTS}`}</dd>
          </div>
          {!archive && streak > 0 && (
            <div>
              <dt>{locale === "en" ? "Streak" : "Seria"}</dt>
              <dd>{days(streak, locale)}</dd>
            </div>
          )}
          {info.won && beat != null && (
            <div>
              <dt>{locale === "en" ? "Better than" : "Lepiej niż"}</dt>
              <dd>{locale === "en" ? `${beat}% of players` : `${beat}% graczy`}</dd>
            </div>
          )}
        </dl>
        <Squares attempts={attempts} label={info.score} className={SQUARE} />
        <Menu
          primaryRef={primary}
          next={next}
          archiveLabel={archiveOption(info.waitingCount, archive, info.archiveLabel, locale)}
          archiveHref={info.archiveHref}
          onClose={onClose}
          className="ge-menu"
        />
        {!archive && <Countdown label="Continue?" />}
      </div>
    </section>
  );
}
