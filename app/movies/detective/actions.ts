"use server";

import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { addDays, puzzleNumber, warsawDate } from "@/lib/date";
import {
  CLUE_KEYS,
  DETECTIVE_ATTEMPTS,
  compareMovies,
  dayIndex,
  pickHint,
  solvedFeedback,
  type DetectiveAnswer,
  type DetectiveGuess,
  type DetectiveHint,
} from "@/lib/detective";
import { loadDetectiveCandidates } from "@/lib/detectiveCandidates";
import { loadFacts, loadTitleFacts } from "@/lib/detectivePool";

export type DetectiveResult<T> = { ok: true; data: T } | { ok: false; error: string };

const BROKEN = "Nie udało się połączyć ze śledztwem. Spróbuj ponownie za chwilę.";
const CLOSED = "Ta zagadka jest już zamknięta. Wróć na dzisiejszą.";

function connect() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const secret = process.env.ADMIN_SECRET;
  if (!url || !secret) throw new Error("missing configuration");
  return { client: new ConvexHttpClient(url), secret };
}

async function guard<T>(work: () => Promise<DetectiveResult<T>>): Promise<DetectiveResult<T>> {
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

async function ensureDay(date: string): Promise<Doc<"detectiveDays"> | null> {
  const { client, secret } = connect();
  const existing = await client.query(api.detective.getDay, { secret, date });
  if (existing) return existing;
  if (date !== warsawDate()) return null;
  const used = new Set(await client.query(api.detective.recentAnswers, { secret }));
  const candidates = (await loadDetectiveCandidates()).filter((candidate) => !used.has(candidate.tmdbId));
  if (!candidates.length) return null;
  const pick = candidates[dayIndex(date, candidates.length)];
  const facts = await loadFacts(pick.tmdbId);
  if (!facts) return null;
  return await client.mutation(api.detective.createDay, {
    secret,
    date,
    titleId: pick.titleId as Id<"titles">,
    facts,
  });
}

export async function openCase(date: string): Promise<DetectiveResult<{ number: number }>> {
  return guard(async () => {
    if (!playable(date)) return { ok: false, error: CLOSED };
    const day = await ensureDay(date);
    if (!day) return { ok: false, error: "Nie udało się wybrać filmu na dziś. Spróbuj za kilka minut." };
    return { ok: true, data: { number: puzzleNumber(date) } };
  });
}

export async function guessMovie(date: string, titleId: string): Promise<DetectiveResult<DetectiveGuess>> {
  return guard(async () => {
    if (!playable(date)) return { ok: false, error: CLOSED };
    const day = await ensureDay(date);
    if (!day) return { ok: false, error: CLOSED };
    const { client, secret } = connect();
    const title = await client.query(api.detective.title, { secret, id: titleId });
    if (!title) return { ok: false, error: "Wybierz film z listy podpowiedzi." };
    const base = { titleId: title._id as string, title: title.title, year: title.year };
    if (title._id === day.titleId) {
      return {
        ok: true,
        data: { ...base, poster: day.facts.poster, correct: true, feedback: solvedFeedback(day.facts) },
      };
    }
    const facts = await loadTitleFacts(title.title, title.originalTitle ?? null, title.year);
    if (!facts) return { ok: false, error: "Nie mamy danych o tym filmie. Wybierz inny." };
    const correct = facts.id === day.facts.id;
    return {
      ok: true,
      data: {
        ...base,
        poster: facts.poster,
        correct,
        feedback: correct ? solvedFeedback(day.facts) : compareMovies(facts, day.facts),
      },
    };
  });
}

export async function hintCase(date: string, known: string[]): Promise<DetectiveResult<DetectiveHint>> {
  return guard(async () => {
    if (!playable(date)) return { ok: false, error: CLOSED };
    const day = await ensureDay(date);
    if (!day) return { ok: false, error: CLOSED };
    const hint = pickHint(day.facts, known);
    if (!hint) return { ok: false, error: "Wszystkie poszlaki są już znane." };
    return { ok: true, data: hint };
  });
}

export async function revealCase(
  date: string,
  titleIds: string[],
  hints = 0,
): Promise<DetectiveResult<DetectiveAnswer>> {
  return guard(async () => {
    const { client, secret } = connect();
    const day = await client.query(api.detective.getDay, { secret, date });
    if (!day) return { ok: false, error: CLOSED };
    const spent = new Set(titleIds).size + Math.min(Math.max(0, Math.floor(hints)), CLUE_KEYS.length);
    const finished = titleIds.includes(day.titleId as string) || spent >= DETECTIVE_ATTEMPTS;
    if (!finished) return { ok: false, error: "Najpierw dokończ śledztwo." };
    const title = await client.query(api.detective.title, { secret, id: day.titleId as string });
    return {
      ok: true,
      data: {
        title: title?.title ?? day.facts.title,
        year: title?.year ?? day.facts.year,
        poster: day.facts.poster,
        facts: day.facts,
      },
    };
  });
}
