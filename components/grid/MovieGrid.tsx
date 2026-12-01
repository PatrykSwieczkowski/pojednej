"use client";

import { useQuery } from "convex/react";
import { Plus, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { gridSummary, guessCell, openGrid } from "@/app/movies/grid/actions";
import { api } from "@/convex/_generated/api";
import { puzzleNumber, warsawDate } from "@/lib/date";
import { GRID_SIZE, categoryParts, gridShare, type Category, type GridCellSummary, type GridHit } from "@/lib/grid";
import type { TitleEntry } from "@/lib/search";
import { loadGrid, saveGrid, type GridState } from "@/lib/storage";
import { GuessInput } from "../game/GuessInput";

function Header({ category, axis }: { category: Category; axis: "row" | "col" }) {
  const { kind, text } = categoryParts(category);
  const person = category.kind === "actor" || category.kind === "director";
  const studio = category.kind === "studio";
  return (
    <div
      className={`grid-head is-${axis} ${person ? "is-person" : ""} ${studio ? "is-studio" : ""}`}
      role={axis === "col" ? "columnheader" : "rowheader"}
    >
      {person && (
        <span className="grid-head-photo" aria-hidden="true">
          {category.image ? (
            <Image src={category.image} alt="" fill unoptimized draggable={false} sizes="72px" />
          ) : (
            <span className="grid-head-initials">
              {text
                .split(" ")
                .map((part) => part[0])
                .slice(0, 2)
                .join("")}
            </span>
          )}
        </span>
      )}
      {studio && (
        <span className="grid-head-studio-mark" aria-hidden="true">
          {category.image ? (
            <Image
              src={category.image}
              alt=""
              fill
              unoptimized
              draggable={false}
              sizes="96px"
              className="grid-head-studio-logo"
            />
          ) : (
            <span className="grid-head-initials">{text.slice(0, 2).toLocaleUpperCase("pl")}</span>
          )}
        </span>
      )}
      {category.kind === "oscar" && (
        <Image
          src="/cinema/trophy.png"
          alt=""
          width={40}
          height={40}
          unoptimized
          draggable={false}
          className="grid-head-trophy"
        />
      )}
      {!person && <span className="grid-head-kind">{kind}</span>}
      <span className="grid-head-text">{text}</span>
    </div>
  );
}

function share(summary: GridCellSummary | undefined) {
  if (!summary?.yours || !summary.total) return null;
  return Math.max(1, Math.round((summary.yours / summary.total) * 100));
}

export function MovieGrid() {
  const [date] = useState(() => warsawDate());
  const [state, setState] = useState<GridState>(() => loadGrid(date));
  const [board, setBoard] = useState<{ rows: Category[]; cols: Category[] } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [copied, setCopied] = useState(false);
  const titles = useQuery(api.game.titles, { mode: "movies" }) as TitleEntry[] | undefined;
  const number = puzzleNumber(date);
  const size = board?.rows.length ?? state.size ?? GRID_SIZE;
  const cellsCount = size * size;
  const attemptsLimit = cellsCount;
  const filled = useMemo(() => {
    const cells: (GridHit | null)[] = Array.from({ length: cellsCount }, () => null);
    for (const hit of state.hits) cells[hit.cell] = hit;
    return cells;
  }, [cellsCount, state.hits]);
  const over = state.attempts >= attemptsLimit || state.hits.length >= cellsCount;
  const excluded = useMemo(() => new Set(state.used), [state.used]);

  const update = (next: GridState) => {
    setState(next);
    saveGrid(date, next);
  };

  const finish = async (next: GridState) => {
    const result = await gridSummary(date);
    if (!result.ok) {
      setError(result.error);
      update(next);
      return;
    }
    update({ ...next, summary: result.data });
  };

  const start = useEffectEvent(async () => {
    const opened = await openGrid(date);
    if (!opened.ok) {
      setError(opened.error);
      return;
    }
    setBoard({ rows: opened.data.rows, cols: opened.data.cols });
    const openedSize = opened.data.rows.length;
    const restored: GridState = {
      size: openedSize,
      attempts: opened.data.attempts.length,
      used: opened.data.attempts.map((attempt) => attempt.titleId),
      hits: opened.data.attempts
        .filter((attempt) => attempt.correct)
        .map((attempt) => ({
          cell: attempt.cell,
          correct: true,
          tmdbId: attempt.tmdbId,
          title: attempt.title,
          year: attempt.year,
          poster: attempt.poster,
        })),
      summary: state.summary,
    };
    update(restored);
    const restoredOver =
      restored.attempts >= openedSize * openedSize || restored.hits.length >= openedSize * openedSize;
    if (restoredOver && !restored.summary) await finish(restored);
  });

  useEffect(() => {
    const timer = window.setTimeout(() => void start(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const guess = async (entry: TitleEntry) => {
    if (selected === null || busy || over) return;
    setBusy(true);
    setError(null);
    setNote(null);
    const result = await guessCell(date, selected, entry.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      setShake((value) => value + 1);
      return;
    }
    const hit = result.data;
    const next: GridState = {
      ...state,
      size,
      attempts: state.attempts + 1,
      used: [...state.used, entry.id],
      hits: hit.correct ? [...state.hits, hit] : state.hits,
    };
    if (hit.correct) setSelected(null);
    else {
      setNote(`${hit.title} (${hit.year}) nie pasuje do tej kratki.`);
      setShake((value) => value + 1);
    }
    if (next.attempts >= cellsCount || next.hits.length >= cellsCount) {
      setSelected(null);
      await finish(next);
    } else update(next);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(gridShare(number, filled.map(Boolean), state.attempts, size));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const target =
    selected === null || !board
      ? null
      : {
          row: categoryParts(board.rows[Math.floor(selected / size)]).text,
          col: categoryParts(board.cols[selected % size]).text,
        };

  return (
    <div className="movie-grid" data-mode="grid">
      <div aria-hidden="true" className="movie-grid-scene" />
      <header className="movie-grid-top">
        <h1 className="movie-grid-title font-display">Filmowa siatka</h1>
        <p className="movie-grid-meta">
          <span className="tabular">Plansza #{number}</span>
          <span className="tabular">
            Trafione: {state.hits.length}/{cellsCount}
          </span>
          <span className="tabular">Zostało prób: {Math.max(0, attemptsLimit - state.attempts)}</span>
        </p>
      </header>

      {board ? (
        <div
          className="movie-grid-board"
          style={{ "--grid-size": size } as React.CSSProperties}
          role="grid"
          aria-label="Plansza: w każdą kratkę wpisz film pasujący do wiersza i kolumny"
        >
          <div role="row" className="grid-row">
            <div className="grid-corner" aria-hidden="true" />
            {board.cols.map((col) => (
              <Header key={`c-${col.kind}-${col.value}`} category={col} axis="col" />
            ))}
          </div>
          {board.rows.map((row, rowIndex) => (
            <div key={`r-${row.kind}-${row.value}`} role="row" className="grid-row">
              <Header category={row} axis="row" />
              {board.cols.map((col, colIndex) => {
                const cell = rowIndex * size + colIndex;
                const hit = filled[cell];
                const summary = state.summary?.find((item) => item.cell === cell);
                const percent = share(summary);
                const label = `${categoryParts(row).text} i ${categoryParts(col).text}`;
                if (hit) {
                  return (
                    <div key={cell} role="gridcell" className="grid-cell is-hit" aria-label={`${label}: ${hit.title}`}>
                      {hit.poster && <Image src={hit.poster} alt="" fill unoptimized draggable={false} sizes="160px" />}
                      <span className="grid-cell-title">{hit.title}</span>
                      {percent !== null && (
                        <span className="grid-cell-rarity tabular" title="Tyle graczy wybrało ten film">
                          {percent}%
                        </span>
                      )}
                    </div>
                  );
                }
                if (over) {
                  return (
                    <div key={cell} role="gridcell" className="grid-cell is-empty" aria-label={`${label}: pusto`}>
                      {summary?.examples.length ? (
                        <span className="grid-cell-examples">np. {summary.examples.join(", ")}</span>
                      ) : null}
                    </div>
                  );
                }
                return (
                  <div key={cell} role="gridcell" className="grid-cell-slot">
                    <button
                      type="button"
                      aria-label={`Wybierz kratkę: ${label}`}
                      aria-pressed={selected === cell}
                      onClick={() => {
                        setSelected(cell);
                        setNote(null);
                        setError(null);
                      }}
                      className={`grid-cell is-open ${selected === cell ? "is-selected" : ""}`}
                    >
                      <Plus aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        !error && (
          <p className="movie-grid-loading" role="status">
            Układam planszę
          </p>
        )
      )}

      {error && (
        <p role="alert" className="movie-grid-error">
          {error}
        </p>
      )}

      {over && (
        <section className="movie-grid-end" aria-live="polite">
          <h2 className="font-display">
            {state.hits.length === cellsCount ? "Cała siatka!" : `Trafione ${state.hits.length} z ${cellsCount}`}
          </h2>
          <p>Procent przy filmie mówi, ilu graczy wybrało to samo. Im mniej, tym rzadszy wybór.</p>
          <div className="movie-grid-actions">
            <button type="button" onClick={() => void copy()} className="movie-grid-share font-display">
              {copied ? "Skopiowano" : "Kopiuj wynik"}
            </button>
            <Link href="/" className="movie-grid-link">
              Wróć na pulpit
            </Link>
          </div>
        </section>
      )}

      {!over && board && (
        <div className="movie-grid-bar">
          {target ? (
            <>
              <p className="movie-grid-target">
                <span>
                  Film: <b>{target.row}</b> i <b>{target.col}</b>
                </span>
                <button type="button" aria-label="Zamknij wybór kratki" onClick={() => setSelected(null)}>
                  <X aria-hidden="true" />
                </button>
              </p>
              {note && (
                <p className="movie-grid-note" role="status">
                  {note}
                </p>
              )}
              <GuessInput
                titles={titles}
                placeholder="Wpisz tytuł filmu"
                disabled={busy}
                excluded={excluded}
                shakeKey={shake}
                onGuess={(entry) => void guess(entry)}
              />
            </>
          ) : (
            <p className="movie-grid-hint">Wybierz kratkę, a potem wpisz film, który pasuje do wiersza i kolumny.</p>
          )}
        </div>
      )}
    </div>
  );
}
