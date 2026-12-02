"use client";

import { useQuery } from "convex/react";
import { ArrowDown, ArrowUp, Lightbulb } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from "react";
import { guessMovie, hintCase, openCase, revealCase } from "@/app/movies/detective/actions";
import { api } from "@/convex/_generated/api";
import { addDays, puzzleNumber, warsawDate } from "@/lib/date";
import {
  CLUE_KEYS,
  CLUE_LABEL,
  DETECTIVE_ATTEMPTS,
  detectiveShare,
  knownClues,
  money,
  type DetectiveGuess,
  type Direction,
  type Mark,
} from "@/lib/detective";
import { typewriter } from "@/lib/fonts";
import type { TitleEntry } from "@/lib/search";
import { loadCase, loadCaseStats, recordCase, saveCase, type CaseState, type CaseStats } from "@/lib/storage";
import { GuessInput } from "../game/GuessInput";
import { tr, useLocale } from "@/lib/i18n";

const SHORT_COUNTRY: Record<string, string> = {
  "Stany Zjednoczone": "USA",
  "Wielka Brytania": "Wlk. Brytania",
  "Nowa Zelandia": "N. Zelandia",
};

const MARK_LABEL: Record<Mark, string> = {
  match: "zgadza się",
  close: "blisko",
  partial: "częściowo",
  none: "pudło",
  unknown: "brak danych",
};

const COLUMNS = ["Rok", "Gatunek", "Studio", "Obsada", "Kraj", "Typ filmu", "Zarobki"];

const COUNTRY_EN: Record<string, string> = {
  "Stany Zjednoczone": "United States",
  "Wielka Brytania": "United Kingdom",
  "Nowa Zelandia": "New Zealand",
  Francja: "France",
  Niemcy: "Germany",
  Włochy: "Italy",
  Hiszpania: "Spain",
  Kanada: "Canada",
  Australia: "Australia",
  Japonia: "Japan",
  Chiny: "China",
  Indie: "India",
  Polska: "Poland",
  Meksyk: "Mexico",
  Brazylia: "Brazil",
  Korea: "Korea",
};

function list(values: string[], limit = 2, locale: "pl" | "en" = "pl") {
  if (!values.length) return locale === "en" ? "no data" : "brak danych";
  const shown = values
    .slice(0, limit)
    .map((value) => (locale === "en" ? (COUNTRY_EN[value] ?? value) : value))
    .join(", ");
  return values.length > limit ? `${shown} +${values.length - limit}` : shown;
}

function Arrow({ direction, what }: { direction: Direction; what: string }) {
  const locale = useLocale();
  if (!direction) return null;
  const Icon = direction === "up" ? ArrowUp : ArrowDown;
  return (
    <>
      <Icon aria-hidden="true" className="detective-arrow" />
      <span className="sr-only">
        {locale === "en"
          ? `, the answer has ${direction === "up" ? "more" : "less"} ${what}`
          : `, szukany ma ${what} ${direction === "up" ? "więcej" : "mniej"}`}
      </span>
    </>
  );
}

function Cell({ label, mark, children }: { label: string; mark: Mark; children: ReactNode }) {
  const locale = useLocale();
  return (
    <div className={`detective-cell is-${mark}`}>
      <span className="detective-cell-label">{label}</span>
      <span className="detective-cell-value">
        {children}
        <span className="sr-only">
          {" "}
          (
          {locale === "en"
            ? { match: "match", close: "close", partial: "partial match", none: "no match", unknown: "no data" }[mark]
            : MARK_LABEL[mark]}
          )
        </span>
      </span>
    </div>
  );
}

function GuessRow({ guess, fresh }: { guess: DetectiveGuess; fresh: boolean }) {
  const locale = useLocale();
  const { feedback } = guess;
  return (
    <li className={`detective-row ${guess.correct ? "is-solved" : ""} ${fresh ? "is-new" : ""}`}>
      <div className="detective-suspect">
        <span className="detective-photo">
          {(locale === "en" ? (guess.englishPoster ?? guess.poster) : guess.poster) && (
            <Image
              src={(locale === "en" ? (guess.englishPoster ?? guess.poster) : guess.poster)!}
              alt=""
              fill
              unoptimized
              draggable={false}
              sizes="48px"
            />
          )}
        </span>
        <span className="detective-suspect-name">
          {locale === "en" ? (guess.englishTitle ?? guess.title) : guess.title}
          {guess.year ? <span className="tabular"> ({guess.year})</span> : null}
        </span>
      </div>
      <Cell label={tr("Rok", locale)} mark={feedback.year.mark}>
        <span className="tabular">{feedback.year.value ?? "?"}</span>
        <Arrow direction={feedback.year.direction} what={locale === "en" ? "years" : "lat"} />
      </Cell>
      <Cell label={tr("Gatunek", locale)} mark={feedback.genres.mark}>
        {list(feedback.genres.value, 2, locale)}
      </Cell>
      <Cell label={tr("Studio", locale)} mark={feedback.studios.mark}>
        {list(feedback.studios.value, 2, locale)}
      </Cell>
      <Cell label={tr("Obsada", locale)} mark={feedback.cast.mark}>
        {feedback.cast.shared.length
          ? list(feedback.cast.shared, 2, locale)
          : feedback.cast.mark === "unknown"
            ? locale === "en"
              ? "no data"
              : "brak danych"
            : locale === "en"
              ? "no shared cast"
              : "nikt wspólny"}
      </Cell>
      <Cell label={tr("Kraj", locale)} mark={feedback.countries.mark}>
        {list(
          feedback.countries.value.map((country) => SHORT_COUNTRY[country] ?? country),
          2,
          locale,
        )}
      </Cell>
      <Cell label={locale === "en" ? "Type" : "Typ filmu"} mark={feedback.media.mark}>
        {feedback.media.value === "animated"
          ? locale === "en"
            ? "Animated"
            : "Animowany"
          : feedback.media.value === "liveAction"
            ? locale === "en"
              ? "Live action"
              : "Aktorski"
            : locale === "en"
              ? "no data"
              : "brak danych"}
      </Cell>
      <Cell label={tr("Zarobki", locale)} mark={feedback.revenue.mark}>
        <span className="tabular">{money(feedback.revenue.value)}</span>
        <Arrow direction={feedback.revenue.direction} what={locale === "en" ? "revenue" : "zarobków"} />
      </Cell>
    </li>
  );
}

function Legend() {
  const locale = useLocale();
  return (
    <ul className="detective-legend" aria-label={locale === "en" ? "Clue colors" : "Kolory wskazówek"}>
      <li>
        <span className="detective-swatch is-match" aria-hidden="true" /> {locale === "en" ? "match" : "zgadza się"}
      </li>
      <li>
        <span className="detective-swatch is-close" aria-hidden="true" />{" "}
        {locale === "en" ? "close or partial match" : "blisko albo częściowo"}
      </li>
      <li>
        <span className="detective-swatch is-none" aria-hidden="true" /> {locale === "en" ? "no match" : "pudło"}
      </li>
      <li>
        <ArrowUp aria-hidden="true" className="detective-arrow" />{" "}
        {locale === "en" ? "the answer is newer or earned more" : "szukany jest nowszy albo zarobił więcej"}
      </li>
    </ul>
  );
}

export function Detective() {
  const locale = useLocale();
  const [date] = useState(() => warsawDate());
  const [state, setState] = useState<CaseState>(() => loadCase(date));
  const [stats, setStats] = useState<CaseStats>(() => loadCaseStats());
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [copied, setCopied] = useState(false);
  const titles = useQuery(api.game.titles, { mode: "movies" }) as TitleEntry[] | undefined;
  const number = puzzleNumber(date);
  const won = state.guesses.some((guess) => guess.correct);
  const used = state.guesses.length + state.hints.length;
  const over = won || used >= DETECTIVE_ATTEMPTS;
  const known = useMemo(() => knownClues(state.guesses, state.hints), [state.guesses, state.hints]);
  const excluded = useMemo(() => new Set(state.guesses.map((guess) => guess.titleId)), [state.guesses]);

  const update = (next: CaseState) => {
    setState(next);
    saveCase(date, next);
  };

  const finish = async (next: CaseState) => {
    const result = await revealCase(date);
    if (!result.ok) {
      setError(result.error);
      update(next);
      return;
    }
    const solved = next.guesses.some((guess) => guess.correct);
    if (!next.recorded) setStats(recordCase(date, solved, addDays(date, -1)));
    update({ ...next, answer: result.data, recorded: true });
  };

  const start = useEffectEvent(async () => {
    const opened = await openCase(date);
    if (!opened.ok) {
      setError(opened.error);
      return;
    }
    const restored =
      opened.data.guesses.length || opened.data.hints.length
        ? { ...state, guesses: opened.data.guesses, hints: opened.data.hints }
        : { guesses: [], hints: [], answer: null, recorded: false };
    update(restored);
    setReady(true);
    const restoredOver =
      restored.guesses.some((guess) => guess.correct) ||
      restored.guesses.length + restored.hints.length >= DETECTIVE_ATTEMPTS;
    if (restoredOver && !restored.answer) await finish(restored);
  });

  useEffect(() => {
    const timer = window.setTimeout(() => void start(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const guess = async (entry: TitleEntry) => {
    if (busy || over) return;
    setBusy(true);
    setError(null);
    const result = await guessMovie(date, entry.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      setShake((value) => value + 1);
      return;
    }
    const next = { ...state, guesses: [...state.guesses, result.data] };
    if (result.data.correct || next.guesses.length + next.hints.length >= DETECTIVE_ATTEMPTS) await finish(next);
    else update(next);
  };

  const askHint = async () => {
    if (busy || over) return;
    setBusy(true);
    setError(null);
    const result = await hintCase(date);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const next = { ...state, hints: [...state.hints, result.data] };
    if (next.guesses.length + next.hints.length >= DETECTIVE_ATTEMPTS) await finish(next);
    else update(next);
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(detectiveShare(number, state.guesses, won, state.hints.length, locale));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const left = DETECTIVE_ATTEMPTS - used;
  const allKnown = CLUE_KEYS.every((key) => known.has(key));

  return (
    <div className="detective" data-mode="detective">
      <div aria-hidden="true" className="detective-scene" />
      <header className="detective-head">
        <h1 className="detective-title font-display">{tr("Detektyw", locale)}</h1>
        <p className="detective-meta">
          <span className="tabular">{locale === "en" ? `Case #${number}` : `Sprawa #${number}`}</span>
          <span className="tabular">
            {over
              ? locale === "en"
                ? `Guesses: ${used}`
                : `Próby: ${used}`
              : locale === "en"
                ? `${left} of ${DETECTIVE_ATTEMPTS} guesses left`
                : `Zostało prób: ${left} z ${DETECTIVE_ATTEMPTS}`}
          </span>
        </p>
      </header>

      <section className={`detective-file ${typewriter.className}`} aria-labelledby="detective-file-title">
        <h2 id="detective-file-title" className="detective-file-title">
          {locale === "en" ? "Case file: suspects" : "Akta sprawy: podejrzani"}
        </h2>
        <Legend />
        <div className="detective-known">
          <p className="detective-known-title">{locale === "en" ? "Known facts" : "Ustalone fakty"}</p>
          <ul className="detective-known-list">
            {CLUE_KEYS.map((key) => {
              const value = known.get(key);
              return (
                <li key={key} className={`detective-known-item ${value ? "is-known" : ""}`}>
                  <span className="detective-cell-label">{tr(CLUE_LABEL[key], locale)}</span>
                  <span>{value ?? "?"}</span>
                </li>
              );
            })}
          </ul>
          {!over && (
            <button
              type="button"
              onClick={() => void askHint()}
              disabled={busy || !ready || allKnown || left <= 1}
              className="detective-hint"
            >
              <Lightbulb aria-hidden="true" />
              {locale === "en" ? "Hint (uses 1 guess)" : "Podpowiedź (zabiera 1 próbę)"}
            </button>
          )}
        </div>
        <div className="detective-columns" aria-hidden="true">
          <span>{locale === "en" ? "Movie" : "Film"}</span>
          {COLUMNS.map((column) => (
            <span key={column}>{tr(column, locale)}</span>
          ))}
        </div>
        {state.guesses.length ? (
          <ol className="detective-rows">
            {state.guesses.map((item, index) => (
              <GuessRow key={item.titleId} guess={item} fresh={index === state.guesses.length - 1} />
            ))}
          </ol>
        ) : (
          <p className="detective-empty">
            {locale === "en"
              ? "Enter any movie. Each guess shows how it matches or differs from the answer."
              : "Wpisz dowolny film. Każda próba pokaże, w czym zgadza się z szukanym, a w czym różni."}
          </p>
        )}
      </section>

      {over && (
        <section className="detective-verdict" aria-live="polite">
          {state.answer ? (
            <>
              <span className="detective-verdict-photo">
                {(locale === "en" ? (state.answer.englishPoster ?? state.answer.poster) : state.answer.poster) && (
                  <Image
                    src={(locale === "en" ? (state.answer.englishPoster ?? state.answer.poster) : state.answer.poster)!}
                    alt=""
                    fill
                    unoptimized
                    draggable={false}
                    sizes="96px"
                  />
                )}
              </span>
              <div className="detective-verdict-body">
                <p className="detective-verdict-kicker">
                  {locale === "en"
                    ? won
                      ? `Case solved in ${used} ${used === 1 ? "guess" : "guesses"}`
                      : "The culprit got away"
                    : won
                      ? `Sprawa rozwiązana w ${used}. próbie`
                      : "Sprawca się wymknął"}
                </p>
                <h2 className="detective-verdict-title font-display">
                  {locale === "en" ? (state.answer.englishTitle ?? state.answer.title) : state.answer.title}
                  {state.answer.year ? <span className="tabular"> ({state.answer.year})</span> : null}
                </h2>
                <p className="detective-verdict-stats">
                  {locale === "en" ? "Streak:" : "Seria:"} <b className="tabular">{stats.streak}</b>{" "}
                  {locale === "en" ? "Best:" : "Najlepsza:"} <b className="tabular">{stats.best}</b>{" "}
                  {locale === "en" ? "Solved:" : "Rozwiązane:"} <b className="tabular">{stats.won}</b>{" "}
                  {locale === "en" ? "of" : "z"} <b className="tabular">{stats.played}</b>
                </p>
                <div className="detective-verdict-actions">
                  <button type="button" onClick={() => void share()} className="detective-share font-display">
                    {locale === "en" ? (copied ? "Copied" : "Copy result") : copied ? "Skopiowano" : "Kopiuj wynik"}
                  </button>
                  <Link href="/" className="detective-link">
                    {locale === "en" ? "Back to dashboard" : "Wróć na pulpit"}
                  </Link>
                </div>
                <p className="detective-next">
                  {locale === "en" ? "A new case at midnight." : "Nowa sprawa o północy."}
                </p>
              </div>
            </>
          ) : (
            <p role="status">{locale === "en" ? "Opening case file" : "Otwieram akta"}</p>
          )}
        </section>
      )}

      {error && (
        <p role="alert" className="detective-error">
          {tr(error, locale)}
        </p>
      )}

      {!over && (
        <div className="detective-bar">
          <GuessInput
            titles={titles}
            placeholder={locale === "en" ? "Enter a movie title" : "Wpisz tytuł podejrzanego filmu"}
            disabled={busy || !ready}
            excluded={excluded}
            shakeKey={shake}
            onGuess={(entry) => void guess(entry)}
          />
        </div>
      )}
    </div>
  );
}
