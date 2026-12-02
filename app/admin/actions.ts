"use server";

import { catalogStep, type CatalogMode } from "@/lib/admin/catalog";
import { addDays, isIsoDate, warsawDate } from "@/lib/date";
import { gridBuilderOptions as createGridBuilderOptions, resolveGridBoard, type Category } from "@/lib/grid";
import { ensureBoard, rerollBoard } from "@/lib/gridBoard";
import { loadGridPool } from "@/lib/gridPool";
import { ensureDetectiveDay, rerollDetectiveDay } from "@/lib/detectiveBoard";
import { loadTitleFacts } from "@/lib/detectivePool";
import type { ImportedTitle } from "@/lib/admin/titleList";
import { findGame } from "@/lib/admin/igdb";
import { combineGameSources } from "@/lib/admin/games";
import { findRawgGame } from "@/lib/admin/rawg";
import type { StockMatch, StockQuery } from "@/lib/admin/stock";
import { findSteamGame } from "@/lib/admin/steam";
import { writePlotClues } from "@/lib/admin/plotWriter";
import { findMovie, movieToStock, plotDraft, type TmdbMovie } from "@/lib/admin/tmdb";
import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  sameText,
  verifySessionToken,
} from "@/lib/admin/session";
import type { Mode, TitleMode } from "@/lib/search";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export type LoginState = { error: string | null };

class Unauthorized extends Error {}

async function requireSecret() {
  const secret = process.env.ADMIN_SECRET;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!secret || !(await verifySessionToken(token, secret))) throw new Unauthorized();
  return secret;
}

function convex() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) throw new Error("Brak NEXT_PUBLIC_CONVEX_URL");
  return new ConvexHttpClient(url);
}

async function run<T>(work: (secret: string, client: ConvexHttpClient) => Promise<T>): Promise<Result<T>> {
  try {
    const secret = await requireSecret();
    return { ok: true, data: await work(secret, convex()) };
  } catch (error) {
    if (error instanceof Unauthorized) return { ok: false, error: "Sesja wygasła. Zaloguj się ponownie." };
    if (error instanceof ConvexError) return { ok: false, error: String(error.data) };
    return { ok: false, error: "Nie udało się połączyć z bazą. Spróbuj ponownie za chwilę." };
  }
}

function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
}

export async function login(_state: LoginState, form: FormData): Promise<LoginState> {
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.ADMIN_SECRET;
  if (!password || !secret) {
    return { error: "Panel nie jest skonfigurowany. Ustaw ADMIN_PASSWORD i ADMIN_SECRET w pliku .env.local." };
  }
  const given = form.get("password");
  if (typeof given !== "string" || !sameText(given, password)) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return { error: "Nieprawidłowe hasło." };
  }
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(secret), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/admin/login");
}

export async function getOverview() {
  return run((secret, client) => client.query(api.admin.overview, { secret }));
}

export async function listPuzzles(mode: Mode) {
  return run((secret, client) => client.query(api.admin.listPuzzles, { secret, mode }));
}

export async function getPuzzle(id: string) {
  return run((secret, client) => client.query(api.admin.getPuzzle, { secret, id: id as Id<"puzzles"> }));
}

export async function getUploadUrl() {
  return run((secret, client) => client.mutation(api.admin.generateUploadUrl, { secret }));
}

export type PuzzleInput = {
  id?: string;
  mode: Mode;
  date: string;
  titleId: string;
  frames: string[];
  lines?: string[];
  clues?: Record<string, string>;
  poster?: string;
  source?: { label: string; url: string };
};

export async function savePuzzle(input: PuzzleInput) {
  return run((secret, client) =>
    client.mutation(api.admin.savePuzzle, {
      secret,
      id: input.id as Id<"puzzles"> | undefined,
      mode: input.mode,
      date: input.date,
      titleId: input.titleId as Id<"titles">,
      frames: input.frames as Id<"_storage">[],
      lines: input.lines,
      clues: input.clues,
      poster: input.poster as Id<"_storage"> | undefined,
      source: input.source,
    }),
  );
}

export async function deletePuzzle(id: string) {
  return run((secret, client) => client.mutation(api.admin.deletePuzzle, { secret, id: id as Id<"puzzles"> }));
}

export async function discardUploads(files: string[]) {
  return run((secret, client) =>
    client.mutation(api.admin.discardUploads, { secret, files: files as Id<"_storage">[] }),
  );
}

export async function listTitles(mode: TitleMode) {
  return run((secret, client) => client.query(api.admin.listTitles, { secret, mode }));
}

export type TitleInput = {
  id?: string;
  mode: TitleMode;
  title: string;
  originalTitle?: string;
  englishTitle?: string;
  year: number;
  platform?: string;
  artist?: string;
};

export async function saveTitle(input: TitleInput) {
  return run((secret, client) =>
    client.mutation(api.admin.saveTitle, { ...input, secret, id: input.id as Id<"titles"> | undefined }),
  );
}

export async function deleteTitle(id: string) {
  return run((secret, client) => client.mutation(api.admin.deleteTitle, { secret, id: id as Id<"titles"> }));
}

export async function importTitles(mode: TitleMode, titles: ImportedTitle[]) {
  return run((secret, client) => client.mutation(api.admin.importTitles, { secret, mode, titles }));
}

export async function importCatalog(mode: CatalogMode, step: number) {
  return run(async (secret, client) => {
    const key = (mode === "movies" ? process.env.TMDB_API_KEY : process.env.RAWG_API_KEY)?.trim();
    if (!key) throw new ConvexError(mode === "movies" ? "Brak klucza TMDB_API_KEY." : "Brak klucza RAWG_API_KEY.");
    let found: Awaited<ReturnType<typeof catalogStep>>;
    try {
      found = await catalogStep(mode, key, step);
    } catch (error) {
      const message = error instanceof Error && /^(TMDB|RAWG)/.test(error.message) ? error.message : null;
      throw new ConvexError(message ?? "Nie udało się pobrać listy z zewnętrznej bazy. Spróbuj ponownie.");
    }
    const saved = await client.mutation(api.admin.importTitles, { secret, mode, titles: found.titles });
    return { ...saved, done: found.done };
  });
}

async function simplePlot(movie: TmdbMovie) {
  const draft = plotDraft(movie);
  if (!draft || !process.env.ANTHROPIC_API_KEY?.trim()) return null;
  try {
    return await writePlotClues(draft);
  } catch {
    return null;
  }
}

export type GridDay = { date: string; rows: Category[]; cols: Category[] } | { date: string; rows: null; cols: null };

export async function gridBoards(days = 7) {
  return run(async () => {
    const today = warsawDate();
    const dates = Array.from({ length: days }, (_, index) => addDays(today, index));
    const boards: GridDay[] = [];
    for (const date of dates) {
      const board = await ensureBoard(date, true);
      boards.push(board ? { date, ...board } : { date, rows: null, cols: null });
    }
    return boards;
  });
}

export async function rerollGrid(date: string) {
  return run(async () => {
    if (!isIsoDate(date) || date < warsawDate())
      throw new ConvexError("Można przelosować tylko dzisiejszą albo przyszłą planszę.");
    const board = await rerollBoard(date);
    return { date, ...board };
  });
}

export async function gridBuilderData() {
  return run(async () => createGridBuilderOptions(await loadGridPool()));
}

export async function setGridBoard(date: string, rows: Category[], cols: Category[]) {
  return run(async (secret, client) => {
    if (!isIsoDate(date) || date < warsawDate()) {
      throw new ConvexError("Można ustawić tylko dzisiejszą albo przyszłą planszę.");
    }
    const board = resolveGridBoard(await loadGridPool(), rows, cols);
    if (!board) throw new ConvexError("Każda kratka musi mieć co najmniej 3 pasujące filmy.");
    const saved = await client.mutation(api.grid.saveBoard, { secret, date, ...board, replace: true });
    return { date, rows: saved.rows, cols: saved.cols };
  });
}

export type DetectiveDay = {
  date: string;
  titleId: string | null;
  title: string | null;
  year: number | null;
  poster: string | null;
  played: boolean;
};

export async function detectiveDays(days = 7) {
  return run(async (secret, client) => {
    const today = warsawDate();
    const dates = Array.from({ length: days }, (_, index) => addDays(today, index));
    const result: DetectiveDay[] = [];
    for (const date of dates) {
      const day = await ensureDetectiveDay(date, true);
      const played = await client.query(api.detective.hasProgress, { secret, date });
      result.push({
        date,
        titleId: day ? String(day.titleId) : null,
        title: day?.facts.title || null,
        year: day?.facts.year ?? null,
        poster: day?.facts.poster ?? null,
        played,
      });
    }
    return result;
  });
}

export async function rerollDetective(date: string) {
  return run(async (secret, client) => {
    if (!isIsoDate(date) || date < warsawDate())
      throw new ConvexError("Można wylosować film tylko na dzisiejszą albo przyszłą sprawę.");
    const day = await rerollDetectiveDay(date);
    if (!day) throw new ConvexError("Nie udało się wybrać filmu. Sprawdź katalog filmów i spróbuj ponownie.");
    return {
      date,
      titleId: String(day.titleId),
      title: day.facts.title,
      year: day.facts.year,
      poster: day.facts.poster,
      played: await client.query(api.detective.hasProgress, { secret, date }),
    };
  });
}

export async function setDetectiveFilm(date: string, titleId: string) {
  return run(async (secret, client) => {
    if (!isIsoDate(date) || date < warsawDate())
      throw new ConvexError("Można zmienić film tylko na dzisiejszą albo przyszłą sprawę.");
    const title = await client.query(api.detective.title, { secret, id: titleId });
    if (!title) throw new ConvexError("Wybierz film z katalogu filmów.");
    const facts = await loadTitleFacts(title.title, title.originalTitle ?? null, title.year, title.englishTitle);
    if (!facts) throw new ConvexError("Nie udało się pobrać danych tego filmu z TMDB. Wybierz inny film.");
    const day = await client.mutation(api.detective.replaceDay, {
      secret,
      date,
      titleId: title._id,
      facts,
    });
    return {
      date,
      titleId: String(day.titleId),
      title: day.facts.title,
      year: day.facts.year,
      poster: day.facts.poster,
      played: await client.query(api.detective.hasProgress, { secret, date }),
    };
  });
}

export async function findStock(mode: Mode, query: StockQuery): Promise<Result<StockMatch | null>> {
  try {
    await requireSecret();
  } catch {
    return { ok: false, error: "Sesja wygasła. Zaloguj się ponownie." };
  }
  try {
    if (mode === "movies") {
      const key = process.env.TMDB_API_KEY?.trim();
      if (!key) {
        return {
          ok: false,
          error:
            "Brak klucza TMDB. Dodaj TMDB_API_KEY do pliku .env.local (darmowy klucz: themoviedb.org/settings/api).",
        };
      }
      const movie = await findMovie(key, query);
      if (!movie) return { ok: true, data: null };
      return { ok: true, data: movieToStock(movie, await simplePlot(movie)) };
    }
    if (mode === "games") {
      const clientId = process.env.IGDB_CLIENT_ID?.trim();
      const secret = process.env.IGDB_CLIENT_SECRET?.trim();
      const rawgKey = process.env.RAWG_API_KEY?.trim();
      const [igdb, steam, rawg] = await Promise.allSettled([
        clientId && secret ? findGame(clientId, secret, query) : Promise.resolve(null),
        findSteamGame(query),
        rawgKey ? findRawgGame(rawgKey, query) : Promise.resolve(null),
      ]);
      return { ok: true, data: combineGameSources({ igdb, steam, rawg }) };
    }
    return { ok: false, error: "Ten tryb nie ma zewnętrznego źródła obrazów." };
  } catch (error) {
    const message = error instanceof Error && /^(TMDB|IGDB|Steam|RAWG)/.test(error.message) ? error.message : null;
    return { ok: false, error: message ?? "Nie udało się połączyć z zewnętrzną bazą. Spróbuj ponownie za chwilę." };
  }
}
