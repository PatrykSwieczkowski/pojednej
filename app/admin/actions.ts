"use server";

import type { ImportedTitle } from "@/lib/admin/titleList";
import { findGame } from "@/lib/admin/igdb";
import { mergeStock, type StockMatch, type StockQuery } from "@/lib/admin/stock";
import { findSteamGame } from "@/lib/admin/steam";
import { findMovie, movieToStock } from "@/lib/admin/tmdb";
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
import type { Mode } from "@/lib/search";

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

export async function listTitles(mode: Mode) {
  return run((secret, client) => client.query(api.admin.listTitles, { secret, mode }));
}

export type TitleInput = {
  id?: string;
  mode: Mode;
  title: string;
  originalTitle?: string;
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

export async function importTitles(mode: Mode, titles: ImportedTitle[]) {
  return run((secret, client) => client.mutation(api.admin.importTitles, { secret, mode, titles }));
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
      return { ok: true, data: movie && movieToStock(movie) };
    }
    if (mode === "games") {
      const clientId = process.env.IGDB_CLIENT_ID?.trim();
      const secret = process.env.IGDB_CLIENT_SECRET?.trim();
      const [igdb, steam] = await Promise.allSettled([
        clientId && secret ? findGame(clientId, secret, query) : Promise.resolve(null),
        findSteamGame(query),
      ]);
      if (igdb.status === "rejected" && steam.status === "rejected") throw igdb.reason;
      const fromIgdb = igdb.status === "fulfilled" ? igdb.value : null;
      const fromSteam = steam.status === "fulfilled" ? steam.value : null;
      if (igdb.status === "rejected" && !fromSteam) throw igdb.reason;
      if (steam.status === "rejected" && !fromIgdb) throw steam.reason;
      const merged = mergeStock(fromIgdb, fromSteam);
      const cleanFirst = mergeStock(fromSteam, fromIgdb);
      return { ok: true, data: merged && cleanFirst ? { ...merged, stills: cleanFirst.stills } : merged };
    }
    return { ok: false, error: "Ten tryb nie ma zewnętrznego źródła obrazów." };
  } catch (error) {
    const message = error instanceof Error && /^(TMDB|IGDB|Steam)/.test(error.message) ? error.message : null;
    return { ok: false, error: message ?? "Nie udało się połączyć z zewnętrzną bazą. Spróbuj ponownie za chwilę." };
  }
}
