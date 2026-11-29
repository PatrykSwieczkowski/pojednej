"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { QUESTIONS, formatValue, isCorrect, nextRound, type DuelMovie, type DuelRound } from "@/lib/duel";
import { loadDuelBest, saveDuelBest } from "@/lib/storage";

type Pick = { index: number; correct: boolean };

export const NEXT_ROUND_MS = 1300;

export function Duel({ pool, random = Math.random }: { pool: DuelMovie[]; random?: () => number }) {
  const [seen, setSeen] = useState<number[]>([]);
  const [round, setRound] = useState<DuelRound | null>(() => nextRound(pool, new Set(), random));
  const [pick, setPick] = useState<Pick | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => loadDuelBest());
  const [record, setRecord] = useState(false);
  const again = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!pick?.correct || !round) return;
    const timer = setTimeout(() => {
      const used = [...seen, round.pair[0].id, round.pair[1].id];
      setSeen(used);
      setRound(nextRound(pool, new Set(used), random, round.question));
      setPick(null);
    }, NEXT_ROUND_MS);
    return () => clearTimeout(timer);
  }, [pick, round, seen, pool, random]);

  useEffect(() => {
    if (pick && !pick.correct) again.current?.focus();
  }, [pick]);

  if (!round) {
    return (
      <div className="duel">
        <div aria-hidden="true" className="duel-scene" />
        <h1 className="duel-title">Wyżej czy niżej</h1>
        <p className="duel-empty">Nie udało się wczytać filmów. Spróbuj ponownie za kilka minut.</p>
        <Link href="/" className="duel-link">
          Wróć na pulpit
        </Link>
      </div>
    );
  }

  const { question, pair } = round;

  const choose = (index: number) => {
    if (pick) return;
    const correct = isCorrect(question, pair[index], pair[1 - index]);
    setPick({ index, correct });
    if (correct) {
      setScore(score + 1);
      return;
    }
    if (score > best) {
      setBest(score);
      setRecord(true);
      saveDuelBest(score);
    }
  };

  const restart = () => {
    setSeen([]);
    setRound(nextRound(pool, new Set(), random));
    setPick(null);
    setScore(0);
    setRecord(false);
  };

  const over = pick !== null && !pick.correct;

  return (
    <div className="duel">
      <div aria-hidden="true" className="duel-scene" />
      <div className="duel-head">
        <h1 className="duel-title">Wyżej czy niżej</h1>
        <p className="duel-score">
          <span>
            Wynik <b className="tabular">{score}</b>
          </span>
          <span>
            Rekord <b className="tabular">{Math.max(best, score)}</b>
          </span>
        </p>
      </div>
      {over ? (
        <section className="duel-over" aria-labelledby="duel-over-title">
          <h2 id="duel-over-title" className="duel-over-title">
            Koniec gry
          </h2>
          <p>
            Wynik: <b className="tabular">{score}</b>
            {record && <span className="duel-record"> To nowy rekord!</span>}
          </p>
          <div className="duel-actions">
            <button ref={again} type="button" onClick={restart} className="duel-again">
              Zagraj jeszcze raz
            </button>
            <Link href="/" className="duel-link">
              Wróć na pulpit
            </Link>
          </div>
        </section>
      ) : (
        <p className="duel-question" aria-live="polite">
          {QUESTIONS[question].text}
        </p>
      )}
      <div className="duel-stage" onContextMenu={(event) => event.preventDefault()}>
        <div className="duel-set">
          {pair.map((movie, index) => {
            const state = !pick ? "" : index === pick.index ? (pick.correct ? "is-right" : "is-wrong") : "is-other";
            return (
              <button
                key={movie.id}
                type="button"
                data-slot={index}
                onClick={() => choose(index)}
                aria-label={movie.title}
                aria-disabled={pick !== null}
                className={`duel-card ${state}`}
              >
                <span className="duel-poster">
                  <Image
                    src={movie.poster}
                    alt=""
                    fill
                    unoptimized
                    draggable={false}
                    sizes="(min-width: 640px) 260px, 40vw"
                  />
                </span>
                <span className="duel-value tabular">{pick ? formatValue(question, movie) : "?"}</span>
              </button>
            );
          })}
          {pair.map((movie, index) => (
            <span key={movie.id} aria-hidden="true" data-slot={index} className="duel-name">
              {movie.title}
            </span>
          ))}
          {pick?.correct && (
            <p className="duel-verdict" role="status">
              Dobrze!<span className="sr-only"> Kolejna para za chwilę</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
