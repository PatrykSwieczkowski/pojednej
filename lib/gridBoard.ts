import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import { warsawDate } from "@/lib/date";
import { loadDetectiveCandidates } from "@/lib/detectiveCandidates";
import { makeBoard, type Board } from "./grid";
import { loadGridPool } from "./gridPool";

function connect() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const secret = process.env.ADMIN_SECRET;
  if (!url || !secret) throw new Error("missing configuration");
  return { client: new ConvexHttpClient(url), secret };
}

export async function ensureBoard(date: string, create: boolean): Promise<Board | null> {
  const { client, secret } = connect();
  const existing = await client.query(api.grid.getBoard, { secret, date });
  if (existing) {
    if (date >= warsawDate() && existing.rows.some((row) => row.kind === "director")) {
      const hasProgress = await client.query(api.grid.hasProgress, { secret, date });
      if (!hasProgress) {
        const updated = await rerollBoard(date);
        if (updated) return updated;
      }
    }
    return { rows: existing.rows, cols: existing.cols };
  }
  if (!create) return null;
  const board = makeBoard(await loadGridPool(), date);
  if (!board) return null;
  const saved = await client.mutation(api.grid.saveBoard, { secret, date, ...board, replace: false });
  return { rows: saved.rows, cols: saved.cols };
}

async function generateBoard(seed: string, exclude?: Board): Promise<Board> {
  if (!process.env.TMDB_API_KEY?.trim()) throw new ConvexError("Brak TMDB_API_KEY w konfiguracji hostingu.");
  const candidates = await loadDetectiveCandidates();
  if (!candidates.length) {
    throw new ConvexError("Nie znaleziono filmów z katalogu. Zaimportuj filmy w panelu Baza tytułów → Tytuły filmów.");
  }
  const pool = await loadGridPool();
  if (!pool.length) {
    throw new ConvexError(
      "Nie udało się pobrać szczegółów filmów z TMDB. Sprawdź klucz TMDB_API_KEY i spróbuj ponownie.",
    );
  }
  const board = makeBoard(pool, seed, exclude) ?? (exclude ? makeBoard(pool, seed, exclude, 1) : null);
  if (!board) {
    if (exclude) throw new ConvexError("Nie ma innej poprawnej planszy. Uzupełnij pulę filmów, aby zmienić układ.");
    throw new ConvexError(
      `Nie można ułożyć planszy z puli ${pool.length} filmów. Uzupełnij katalog filmów i spróbuj ponownie.`,
    );
  }
  return board;
}

export async function rerollBoard(date: string): Promise<Board> {
  const { client, secret } = connect();
  const existing = await client.query(api.grid.getBoard, { secret, date });
  const board = await generateBoard(`${date}:${Date.now()}`, existing ?? undefined);
  const saved = await client.mutation(api.grid.saveBoard, { secret, date, ...board, replace: true });
  return { rows: saved.rows, cols: saved.cols };
}
