"use client";

import { useQuery } from "convex/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { answerDuel, saveDuelName, startDuel } from "@/app/movies/higher-lower/actions";
import { api } from "@/convex/_generated/api";
import { DUEL_KINDS, DUEL_KIND_KEYS, type DuelKind } from "@/lib/duel";
import type { PublicRound } from "@/lib/duelGame";
import { NAME_MAX } from "@/lib/duelName";
import { prepareDuelPoolsInBackground } from "@/lib/duelWarmup";
import { loadDuelBest, loadDuelKind, saveDuelBest, saveDuelKind } from "@/lib/storage";
import { Modal } from "../modals/Modal";
import { tr, useLocale } from "@/lib/i18n";

type Pick = { index: number; correct: boolean; values: [string, string] };

export const NEXT_ROUND_MS = 1300;

function Leaderboard({ kind, highlight }: { kind: DuelKind; highlight: string | null }) {
  const locale = useLocale();
  const rows = useQuery(api.duel.leaderboard, { kind });
  if (rows === undefined)
    return <p className="duel-board-empty">{locale === "en" ? "Loading leaderboard" : "Wczytuję ranking"}</p>;
  if (rows.length === 0)
    return (
      <p className="duel-board-empty">
        {locale === "en"
          ? "The leaderboard is empty. Score a point and be the first to join."
          : "Ranking jest pusty. Zdobądź punkt i wpisz się pierwszy."}
      </p>
    );
  return (
    <ol className="duel-board">
      {rows.map((row, index) => (
        <li key={row.id} className={row.id === highlight ? "is-you" : undefined}>
          <span className="duel-board-rank tabular">{index + 1}.</span>
          <span className="duel-board-name">{row.name}</span>
          <span className="duel-board-score tabular">{row.score}</span>
        </li>
      ))}
    </ol>
  );
}

export function Duel() {
  const locale = useLocale();
  const [kind, setKind] = useState<DuelKind>(() => loadDuelKind());
  const [runId, setRunId] = useState<string | null>(null);
  const [round, setRound] = useState<PublicRound | null>(null);
  const [next, setNext] = useState<PublicRound | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => loadDuelBest(kind));
  const [record, setRecord] = useState(false);
  const [over, setOver] = useState(false);
  const [ranked, setRanked] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [boardOpen, setBoardOpen] = useState(false);
  const again = useRef<HTMLButtonElement>(null);

  const start = async (chosen: DuelKind = kind) => {
    setBusy(true);
    setError(null);
    setRound(null);
    const result = await startDuel(chosen);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setRunId(result.data.runId);
    setRound(result.data.round);
    setNext(null);
    setPick(null);
    setScore(0);
    setRecord(false);
    setOver(false);
    setRanked(false);
    setSaved(null);
    setName("");
    setNameError(null);
  };

  const startOnMount = useEffectEvent(() => {
    setBusy(true);
    void prepareDuelPoolsInBackground().then(() => start());
  });
  useEffect(() => {
    const id = window.setTimeout(() => startOnMount(), 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!pick?.correct || !next) return;
    const timer = setTimeout(() => {
      setRound(next);
      setNext(null);
      setPick(null);
    }, NEXT_ROUND_MS);
    return () => clearTimeout(timer);
  }, [pick, next]);

  useEffect(() => {
    if (over && !ranked) again.current?.focus();
  }, [over, ranked]);

  const switchKind = (chosen: DuelKind) => {
    if (chosen === kind || busy) return;
    setKind(chosen);
    saveDuelKind(chosen);
    setBest(loadDuelBest(chosen));
    void start(chosen);
  };

  const choose = async (index: number) => {
    if (pick || busy || !runId) return;
    setBusy(true);
    setError(null);
    const result = await answerDuel(runId, index);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const { correct, values, score: total, next: upcoming, ranked: inTop } = result.data;
    setPick({ index, correct, values });
    setScore(total);
    if (upcoming) {
      setNext(upcoming);
      return;
    }
    setOver(true);
    setRanked(inTop);
    if (total > best) {
      setBest(total);
      setRecord(true);
      saveDuelBest(total, kind);
    }
  };

  const submitName = async (event: FormEvent) => {
    event.preventDefault();
    if (!runId || busy) return;
    setBusy(true);
    setNameError(null);
    const result = await saveDuelName(runId, name);
    setBusy(false);
    if (!result.ok) {
      setNameError(result.error);
      return;
    }
    setSaved(result.data);
    setBoardOpen(true);
  };

  const head = (
    <div className="duel-head">
      <h1 className="duel-title">{locale === "en" ? "Higher or lower" : "Wyżej czy niżej"}</h1>
      <div className="duel-kinds" role="radiogroup" aria-label={locale === "en" ? "Movie type" : "Rodzaj filmów"}>
        {DUEL_KIND_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={key === kind}
            disabled={busy && key !== kind}
            onClick={() => switchKind(key)}
          >
            {tr(DUEL_KINDS[key].label, locale)}
          </button>
        ))}
      </div>
      <p className="duel-score">
        <span>
          {locale === "en" ? "Score" : "Wynik"} <b className="tabular">{score}</b>
        </span>
        <span>
          {locale === "en" ? "Best" : "Rekord"} <b className="tabular">{Math.max(best, score)}</b>
        </span>
        <button type="button" onClick={() => setBoardOpen(true)} className="duel-board-open">
          {locale === "en" ? "Leaderboard" : "Ranking"}
        </button>
      </p>
    </div>
  );

  const board = (
    <Modal
      open={boardOpen}
      title={`${locale === "en" ? "Top players" : "Najlepsi gracze"}: ${tr(DUEL_KINDS[kind].label, locale).toLowerCase()}`}
      onClose={() => setBoardOpen(false)}
    >
      <Leaderboard kind={kind} highlight={saved} />
    </Modal>
  );

  if (!round) {
    return (
      <div className="duel">
        <div aria-hidden="true" className="duel-scene" />
        {head}
        {error ? (
          <>
            <p className="duel-empty">{tr(error, locale)}</p>
            <button type="button" onClick={() => void start()} className="duel-again">
              {locale === "en" ? "Try again" : "Spróbuj ponownie"}
            </button>
          </>
        ) : (
          <p className="duel-empty" role="status">
            {locale === "en" ? "Picking movies" : "Losuję filmy"}
          </p>
        )}
        {board}
      </div>
    );
  }

  return (
    <div className="duel">
      <div aria-hidden="true" className="duel-scene" />
      {head}
      {over ? (
        <section className="duel-over" aria-labelledby="duel-over-title">
          <h2 id="duel-over-title" className="duel-over-title">
            {locale === "en" ? "Game over" : "Koniec gry"}
          </h2>
          <p>
            {locale === "en" ? "Score:" : "Wynik:"} <b className="tabular">{score}</b>
            {record && (
              <span className="duel-record"> {locale === "en" ? "New personal best!" : "To nowy rekord!"}</span>
            )}
          </p>
          {ranked && !saved && (
            <form onSubmit={submitName} className="duel-name-form">
              <label htmlFor="duel-name" className="duel-name-label">
                {locale === "en"
                  ? "You're in the top 10! Add a nickname to the leaderboard"
                  : "Jesteś w top 10! Wpisz nick do rankingu"}
              </label>
              <input
                id="duel-name"
                value={name}
                maxLength={NAME_MAX}
                autoComplete="nickname"
                autoFocus
                onChange={(event) => setName(event.target.value)}
                className="duel-name-input"
              />
              <button type="submit" disabled={busy} className="duel-again">
                {locale === "en" ? "Save" : "Zapisz"}
              </button>
              {nameError && (
                <p role="alert" className="duel-name-error">
                  {tr(nameError, locale)}
                </p>
              )}
            </form>
          )}
          {saved && (
            <p className="duel-record">
              {locale === "en" ? "Your nickname is on the leaderboard." : "Twój nick jest w rankingu."}
            </p>
          )}
          <div className="duel-actions">
            <button ref={again} type="button" disabled={busy} onClick={() => void start()} className="duel-again">
              {locale === "en" ? "Play again" : "Zagraj jeszcze raz"}
            </button>
            <Link href="/" className="duel-link">
              {locale === "en" ? "Back to dashboard" : "Wróć na pulpit"}
            </Link>
          </div>
        </section>
      ) : (
        <p className="duel-question" aria-live="polite">
          {tr(round.question, locale)}
        </p>
      )}
      {error && (
        <p role="alert" className="duel-error">
          {tr(error, locale)}{" "}
          <button type="button" onClick={() => void start()} className="duel-error-restart">
            {locale === "en" ? "Start a new game" : "Zacznij nową grę"}
          </button>
        </p>
      )}
      <div className="duel-stage">
        <div className="duel-set">
          {round.pair.map((movie, index) => {
            const state = !pick ? "" : index === pick.index ? (pick.correct ? "is-right" : "is-wrong") : "is-other";
            return (
              <button
                key={movie.id}
                type="button"
                data-slot={index}
                onClick={() => void choose(index)}
                aria-label={locale === "en" ? (movie.englishTitle ?? movie.title) : movie.title}
                aria-disabled={pick !== null || busy}
                className={`duel-card ${state}`}
              >
                <span className="duel-poster">
                  <Image
                    src={locale === "en" ? (movie.englishPoster ?? movie.poster) : movie.poster}
                    alt=""
                    fill
                    unoptimized
                    draggable={false}
                    sizes="(min-width: 640px) 260px, 40vw"
                  />
                </span>
                <span className="duel-value tabular">{pick ? pick.values[index] : "?"}</span>
              </button>
            );
          })}
          {round.pair.map((movie, index) => (
            <span key={movie.id} aria-hidden="true" data-slot={index} className="duel-name">
              {locale === "en" ? (movie.englishTitle ?? movie.title) : movie.title}
            </span>
          ))}
          {pick?.correct && (
            <p className="duel-verdict" role="status">
              {locale === "en" ? "Correct!" : "Dobrze!"}
              <span className="sr-only"> {locale === "en" ? "Next pair coming up" : "Kolejna para za chwilę"}</span>
            </p>
          )}
        </div>
      </div>
      {board}
    </div>
  );
}
