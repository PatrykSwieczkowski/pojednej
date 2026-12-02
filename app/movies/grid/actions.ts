"use server";

import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import { addDays, puzzleNumber, warsawDate } from "@/lib/date";
import { loadTitleFacts } from "@/lib/detectivePool";
import { cellAnswers, fits, type Board, type Category, type GridCellSummary, type GridHit } from "@/lib/grid";
import { ensureBoard } from "@/lib/gridBoard";
import { loadGridPool } from "@/lib/gridPool";
import { loadOscarWinners } from "@/lib/oscars";
import { playerSessionId } from "@/lib/playerSession";

export type GridResult<T> = { ok: true; data: T } | { ok: false; error: string };

export type GridAttempt = {
  cell: number;
  titleId: string;
  tmdbId: number;
  correct: boolean;
  title: string;
  englishTitle?: string;
  year: number;
  poster: string | null;
  englishPoster?: string | null;
};
export type GridBoard = { number: number; rows: Category[]; cols: Category[]; attempts: GridAttempt[] };

const BROKEN = "Nie udało się połączyć z siatką. Spróbuj ponownie za chwilę.";
const CLOSED = "Ta plansza jest już zamknięta. Wróć na dzisiejszą.";
const EXAMPLES = 3;

function connect() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const secret = process.env.ADMIN_SECRET;
  if (!url || !secret) throw new Error("missing configuration");
  return { client: new ConvexHttpClient(url), secret };
}

async function guard<T>(work: () => Promise<GridResult<T>>): Promise<GridResult<T>> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ConvexError && !String(error.data).includes("Brak dostępu")) {
      return { ok: false, error: String(error.data) };
    }
    return { ok: false, error: BROKEN };
  }
}

function playable(date: string) {
  const today = warsawDate();
  return date === today || date === addDays(today, -1);
}

function cellOf(board: Board, cell: number) {
  const size = board.rows.length;
  if (size !== board.cols.length || !Number.isInteger(cell) || cell < 0 || cell >= size * size) return null;
  return { row: board.rows[Math.floor(cell / size)], col: board.cols[cell % size] };
}

export async function openGrid(date: string): Promise<GridResult<GridBoard>> {
  return guard(async () => {
    if (!playable(date)) return { ok: false, error: CLOSED };
    const board = await ensureBoard(date, date === warsawDate());
    if (!board) return { ok: false, error: "Nie udało się ułożyć planszy na dziś. Spróbuj za kilka minut." };
    const { client, secret } = connect();
    const session = await playerSessionId();
    const progress = await client.query(api.grid.getProgress, { secret, date, session });
    return { ok: true, data: { number: puzzleNumber(date), ...board, attempts: progress?.attempts ?? [] } };
  });
}

export async function guessCell(date: string, cell: number, titleId: string): Promise<GridResult<GridHit>> {
  return guard(async () => {
    if (!playable(date)) return { ok: false, error: CLOSED };
    const board = await ensureBoard(date, false);
    const target = board && cellOf(board, cell);
    if (!target) return { ok: false, error: "Nie ma takiej kratki." };
    const cells = board.rows.length * board.cols.length;
    const { client, secret } = connect();
    const session = await playerSessionId();
    const progress = await client.query(api.grid.getProgress, { secret, date, session });
    const attempts = progress?.attempts ?? [];
    if (attempts.length >= cells) return { ok: false, error: "Wykorzystano już wszystkie próby." };
    if (attempts.some((attempt) => attempt.titleId === titleId)) {
      return { ok: false, error: "Tego filmu użyto już w tej grze." };
    }
    if (attempts.some((attempt) => attempt.cell === cell && attempt.correct)) {
      return { ok: false, error: "Ta kratka jest już wypełniona." };
    }
    const title = await client.query(api.detective.title, { secret, id: titleId });
    if (!title) return { ok: false, error: "Wybierz film z listy podpowiedzi." };
    const found = await loadTitleFacts(title.title, title.originalTitle ?? null, title.year, title.englishTitle);
    if (!found) return { ok: false, error: "Nie mamy danych o tym filmie. Wybierz inny." };
    const facts = { ...found, oscar: (await loadOscarWinners()).includes(found.id) };
    const correct = fits(facts, target.row) && fits(facts, target.col);
    await client.mutation(api.grid.recordAttempt, {
      secret,
      date,
      session,
      cell,
      titleId,
      tmdbId: facts.id,
      correct,
      title: title.title,
      englishTitle: found.englishTitle ?? title.englishTitle,
      year: title.year,
      poster: facts.poster,
      englishPoster: facts.englishPoster,
    });
    return {
      ok: true,
      data: {
        cell,
        correct,
        tmdbId: facts.id,
        title: title.title,
        englishTitle: found.englishTitle ?? title.englishTitle,
        year: title.year,
        poster: facts.poster,
        englishPoster: facts.englishPoster,
      },
    };
  });
}

export async function gridSummary(date: string): Promise<GridResult<GridCellSummary[]>> {
  return guard(async () => {
    if (!playable(date)) return { ok: false, error: CLOSED };
    const board = await ensureBoard(date, false);
    if (!board) return { ok: false, error: CLOSED };
    const cellsCount = board.rows.length * board.cols.length;
    const { client, secret } = connect();
    const session = await playerSessionId();
    const progress = await client.query(api.grid.getProgress, { secret, date, session });
    const attempts = progress?.attempts ?? [];
    const finished =
      attempts.length >= cellsCount || attempts.filter((attempt) => attempt.correct).length >= cellsCount;
    if (!finished) return { ok: false, error: "Najpierw dokończ grę." };
    const stats = await client.query(api.grid.cellStats, { secret, date });
    const pool = await loadGridPool();
    const cells = Array.from({ length: cellsCount }, (_, cell) => {
      const { row, col } = cellOf(board, cell)!;
      const here = stats.filter((item) => item.cell === cell);
      const total = here.reduce((sum, item) => sum + item.count, 0);
      const mine = attempts.find((attempt) => attempt.cell === cell && attempt.correct);
      const yours = mine ? (here.find((item) => item.tmdbId === mine.tmdbId)?.count ?? 0) : null;
      const examples = cellAnswers(pool, row, col)
        .slice(0, EXAMPLES)
        .map((movie) => (movie.year ? `${movie.title} (${movie.year})` : movie.title));
      return { cell, total, yours, examples };
    });
    return { ok: true, data: cells };
  });
}
