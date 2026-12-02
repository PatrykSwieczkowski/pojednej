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
import { tr, useLocale } from "@/lib/i18n";

const CATEGORY_KIND_EN: Record<string, string> = {
  Aktor: "Actor",
  Reżyser: "Director",
  "Typ filmu": "Movie type",
  Studio: "Studio",
  Dekada: "Decade",
  Okres: "Era",
  Gatunek: "Genre",
  Produkcja: "Production",
  "Box office": "Box office",
  Nagroda: "Award",
};

const CATEGORY_TEXT_EN: Record<string, string> = {
  "filmy animowane": "Animated movies",
  "filmy aktorskie": "Live action movies",
  "zdobył Oscara": "Oscar winner",
  Dramat: "Drama",
  Komedia: "Comedy",
  Thriller: "Thriller",
  Horror: "Horror",
  Akcja: "Action",
  Przygodowy: "Adventure",
  Romans: "Romance",
  "Science fiction": "Science fiction",
  Fantasy: "Fantasy",
  Kryminał: "Crime",
  Familijny: "Family",
  "Stany Zjednoczone": "United States",
  "Wielka Brytania": "United Kingdom",
  "Nowa Zelandia": "New Zealand",
  Francja: "France",
  Niemcy: "Germany",
  Włochy: "Italy",
  Hiszpania: "Spain",
  Kanada: "Canada",
  Japonia: "Japan",
  Chiny: "China",
  Indie: "India",
  Polska: "Poland",
  Meksyk: "Mexico",
  Brazylia: "Brazil",
};

function categoryCopy(category: Category, locale: "pl" | "en") {
  const parts = categoryParts(category);
  if (locale === "pl") return parts;
  const text = category.kind === "decade" ? `${category.value}s` : (CATEGORY_TEXT_EN[parts.text] ?? parts.text);
  return { kind: CATEGORY_KIND_EN[parts.kind] ?? parts.kind, text };
}

function Header({ category, axis }: { category: Category; axis: "row" | "col" }) {
  const locale = useLocale();
  const { kind, text } = categoryCopy(category, locale);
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
  const locale = useLocale();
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
          englishTitle: attempt.englishTitle,
          year: attempt.year,
          poster: attempt.poster,
          englishPoster: attempt.englishPoster,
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
      setNote(
        locale === "en"
          ? `${hit.title} (${hit.year}) does not match this square.`
          : `${hit.title} (${hit.year}) nie pasuje do tej kratki.`,
      );
      setShake((value) => value + 1);
    }
    if (next.attempts >= cellsCount || next.hits.length >= cellsCount) {
      setSelected(null);
      await finish(next);
    } else update(next);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(gridShare(number, filled.map(Boolean), state.attempts, size, locale));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const target =
    selected === null || !board
      ? null
      : {
          row: categoryCopy(board.rows[Math.floor(selected / size)], locale).text,
          col: categoryCopy(board.cols[selected % size], locale).text,
        };

  return (
    <div className="movie-grid" data-mode="grid">
      <div aria-hidden="true" className="movie-grid-scene" />
      <header className="movie-grid-top">
        <h1 className="movie-grid-title font-display">{locale === "en" ? "Movie Grid" : "Filmowa siatka"}</h1>
        <p className="movie-grid-meta">
          <span className="tabular">{locale === "en" ? `Grid #${number}` : `Plansza #${number}`}</span>
          <span className="tabular">
            {locale === "en" ? "Solved" : "Trafione"}: {state.hits.length}/{cellsCount}
          </span>
          <span className="tabular">
            {locale === "en" ? "Guesses left" : "Zostało prób"}: {Math.max(0, attemptsLimit - state.attempts)}
          </span>
        </p>
      </header>

      {board ? (
        <div
          className="movie-grid-board"
          style={{ "--grid-size": size } as React.CSSProperties}
          role="grid"
          aria-label={
            locale === "en"
              ? "Grid: enter a movie matching the row and column in each square"
              : "Plansza: w każdą kratkę wpisz film pasujący do wiersza i kolumny"
          }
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
                const rowText = categoryCopy(row, locale).text;
                const colText = categoryCopy(col, locale).text;
                const label = locale === "en" ? `${rowText} and ${colText}` : `${rowText} i ${colText}`;
                if (hit) {
                  return (
                    <div key={cell} role="gridcell" className="grid-cell is-hit" aria-label={`${label}: ${hit.title}`}>
                      {(locale === "en" ? (hit.englishPoster ?? hit.poster) : hit.poster) && (
                        <Image
                          src={(locale === "en" ? (hit.englishPoster ?? hit.poster) : hit.poster)!}
                          alt=""
                          fill
                          unoptimized
                          draggable={false}
                          sizes="160px"
                        />
                      )}
                      <span className="grid-cell-title">
                        {locale === "en" ? (hit.englishTitle ?? hit.title) : hit.title}
                      </span>
                      {percent !== null && (
                        <span
                          className="grid-cell-rarity tabular"
                          title={locale === "en" ? "Players who picked this movie" : "Tyle graczy wybrało ten film"}
                        >
                          {percent}%
                        </span>
                      )}
                    </div>
                  );
                }
                if (over) {
                  return (
                    <div
                      key={cell}
                      role="gridcell"
                      className="grid-cell is-empty"
                      aria-label={`${label}: ${locale === "en" ? "empty" : "pusto"}`}
                    >
                      {summary?.examples.length ? (
                        <span className="grid-cell-examples">
                          {locale === "en" ? "e.g." : "np."} {summary.examples.join(", ")}
                        </span>
                      ) : null}
                    </div>
                  );
                }
                return (
                  <div key={cell} role="gridcell" className="grid-cell-slot">
                    <button
                      type="button"
                      aria-label={`${locale === "en" ? "Choose square" : "Wybierz kratkę"}: ${label}`}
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
            {locale === "en" ? "Setting up the grid" : "Układam planszę"}
          </p>
        )
      )}

      {error && (
        <p role="alert" className="movie-grid-error">
          {tr(error, locale)}
        </p>
      )}

      {over && (
        <section className="movie-grid-end" aria-live="polite">
          <h2 className="font-display">
            {locale === "en"
              ? state.hits.length === cellsCount
                ? "Grid complete!"
                : `Solved ${state.hits.length} of ${cellsCount}`
              : state.hits.length === cellsCount
                ? "Cała siatka!"
                : `Trafione ${state.hits.length} z ${cellsCount}`}
          </h2>
          <p>
            {locale === "en"
              ? "The percentage shows how many players picked the same movie. Lower percentages mean rarer picks."
              : "Procent przy filmie mówi, ilu graczy wybrało to samo. Im mniej, tym rzadszy wybór."}
          </p>
          <div className="movie-grid-actions">
            <button type="button" onClick={() => void copy()} className="movie-grid-share font-display">
              {locale === "en" ? (copied ? "Copied" : "Copy result") : copied ? "Skopiowano" : "Kopiuj wynik"}
            </button>
            <Link href="/" className="movie-grid-link">
              {locale === "en" ? "Back to dashboard" : "Wróć na pulpit"}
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
                  {locale === "en" ? "Movie:" : "Film:"} <b>{target.row}</b> {locale === "en" ? "and" : "i"}{" "}
                  <b>{target.col}</b>
                </span>
                <button
                  type="button"
                  aria-label={locale === "en" ? "Close square selection" : "Zamknij wybór kratki"}
                  onClick={() => setSelected(null)}
                >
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
                placeholder={locale === "en" ? "Enter a movie title" : "Wpisz tytuł filmu"}
                disabled={busy}
                excluded={excluded}
                shakeKey={shake}
                onGuess={(entry) => void guess(entry)}
              />
            </>
          ) : (
            <p className="movie-grid-hint">
              {locale === "en"
                ? "Choose a square, then enter a movie that matches its row and column."
                : "Wybierz kratkę, a potem wpisz film, który pasuje do wiersza i kolumny."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
