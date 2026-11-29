"use client";

import { VT323 } from "next/font/google";
import Link from "next/link";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import { formatCountdown, nextWarsawMidnight } from "@/lib/date";
import { FEATURES } from "@/lib/features";
import { MAX_ATTEMPTS, type Attempt } from "@/lib/game";
import { useNow } from "@/lib/hooks";
import { Squares, days, useEnding, type EndingProps } from "./Ending";

const pixel = VT323({ subsets: ["latin", "latin-ext"], weight: "400", display: "swap" });

export type GameEndingStyle = "arcade" | "rpg" | "save";

export function gameEndingStyle(search: string): GameEndingStyle {
  const chosen = new URLSearchParams(search).get("koniec");
  if (chosen === "automat") return "arcade";
  if (chosen === "rpg") return "rpg";
  if (chosen === "zapis") return "save";
  return FEATURES.gameEnding;
}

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

export function RpgEnding(props: EndingProps) {
  const { primary, info } = useEnding(props);
  const { result, attempts, streak, archive, next, onClose } = props;
  const exp = info.won ? (MAX_ATTEMPTS + 1 - attempts.length) * 10 : 0;
  return (
    <section role="dialog" aria-labelledby={info.titleId} className={`ge-rpg ${pixel.className}`}>
      <div className="ge-rpg-stack">
        <div className="ge-window ge-rpg-main">
          <h2 id={info.titleId} className="ge-rpg-heading">
            {info.won ? "Zwycięstwo!" : "Porażka..."}
          </h2>
          <p className="ge-rpg-line">
            {info.won ? "Zdobyto:" : "Uciekło:"} <strong>{result?.title ?? "..."}</strong>
            {result ? ` (${result.year})` : ""}
          </p>
          <p className="ge-rpg-line">
            {info.won ? `Próby: ${attempts.length}/${MAX_ATTEMPTS}` : `Próby: ${MAX_ATTEMPTS}/${MAX_ATTEMPTS}`}
            {info.won ? `, zdobyte doświadczenie: ${exp} PD` : ""}
          </p>
          {!archive && streak > 0 && (
            <div className="ge-rpg-bar">
              <span>Seria</span>
              <span role="img" aria-label={`Seria: ${days(streak)}`} className="ge-rpg-segments">
                {Array.from({ length: 7 }, (_, index) => (
                  <i key={index} className={index < Math.min(streak, 7) ? "is-full" : ""} />
                ))}
              </span>
              <span>{days(streak)}</span>
            </div>
          )}
          <Squares attempts={attempts} label={info.score} className={SQUARE} />
        </div>
        <Menu
          primaryRef={primary}
          next={next}
          archiveLabel={archiveOption(info.waitingCount, archive, info.archiveLabel)}
          archiveHref={info.archiveHref}
          onClose={onClose}
          className="ge-window ge-menu ge-rpg-menu"
        />
      </div>
    </section>
  );
}

export function SaveEnding(props: EndingProps) {
  const { primary, info } = useEnding(props);
  const { result, attempts, archive, next, onClose } = props;
  return (
    <section role="dialog" aria-labelledby={info.titleId} className={`ge-save ${pixel.className}`}>
      <div className="ge-save-content">
        <h2 id={info.titleId} className="sr-only">
          {info.heading}
        </h2>
        <p aria-hidden="true" className="ge-save-headline">
          Zapisano grę <span className="ge-save-check">✔</span>
        </p>
        <div aria-hidden="true" className="ge-save-progress">
          <span />
        </div>
        <ol className="ge-slots" aria-label="Sloty zapisu">
          <li className="ge-slot is-current">
            <span className="ge-slot-number">#{info.number}</span>
            <span className="ge-slot-body">
              <span className="ge-slot-title">{result?.title ?? "Wczytywanie"}</span>
              <span className="ge-slot-meta">
                {result ? `${result.year}, ` : ""}
                {info.verdict.toLowerCase()}
              </span>
            </span>
            <Squares attempts={attempts} label={info.score} className={SQUARE} />
          </li>
          {info.slots.map((slot) => (
            <li key={slot.number}>
              <Link href={`/archive/games/${slot.number}`} className="ge-slot is-empty">
                <span className="ge-slot-number">#{slot.number}</span>
                <span className="ge-slot-body">
                  <span className="ge-slot-title">Pusty slot</span>
                  <span className="ge-slot-meta">zagadka z archiwum</span>
                </span>
                <span className="ge-slot-play">Zagraj</span>
              </Link>
            </li>
          ))}
        </ol>
        <Menu
          primaryRef={primary}
          next={next}
          archiveLabel={archive ? info.archiveLabel : "Całe archiwum"}
          archiveHref={archive ? info.archiveHref : "/archive/games"}
          onClose={onClose}
          className="ge-menu ge-save-menu"
        />
      </div>
    </section>
  );
}
