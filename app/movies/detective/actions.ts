"use server";

import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { addDays, puzzleNumber, warsawDate } from "@/lib/date";
import {
  DETECTIVE_ATTEMPTS,
  compareMovies,
  dayIndex,
  hintValue,
  pickHint,
  solvedFeedback,
  knownClues,
  type DetectiveAnswer,
  type DetectiveGuess,
  type DetectiveHint,
} from "@/lib/detective";
import { loadDetectiveCandidates } from "@/lib/detectiveCandidates";
import { loadFacts, loadTitleFacts } from "@/lib/detectivePool";
import { playerSessionId } from "@/lib/playerSession";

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

export async function openCase(
  date: string,
): Promise<DetectiveResult<{ number: number; guesses: DetectiveGuess[]; hints: DetectiveHint[] }>> {
  return guard(async () => {
    if (!playable(date)) return { ok: false, error: CLOSED };
    const day = await ensureDay(date);
    if (!day) return { ok: false, error: "Nie udało się wybrać filmu na dziś. Spróbuj za kilka minut." };
    const { client, secret } = connect();
    const session = await playerSessionId();
    const progress = await client.query(api.detective.getProgress, { secret, date, session });
    const savedGuesses = progress
      ? (await Promise.all(progress.guesses.map((guess) => buildGuess(day, guess.titleId, client, secret)))).filter(
          (guess): guess is DetectiveGuess & { tmdbId: number } => guess !== null,
        )
      : [];
    const guesses = savedGuesses.map(({ titleId, title, year, poster, correct, feedback }) => ({
      titleId,
      title,
      year,
      poster,
      correct,
      feedback,
    }));
    const hints = progress
      ? progress.hints.flatMap((key) => {
          const value = hintValue(key, day.facts);
          return value ? [{ key, value }] : [];
        })
      : [];
    return { ok: true, data: { number: puzzleNumber(date), guesses, hints } };
  });
}

async function buildGuess(
  day: Doc<"detectiveDays">,
  titleId: string,
  client: ConvexHttpClient,
  secret: string,
): Promise<(DetectiveGuess & { tmdbId: number }) | null> {
  const title = await client.query(api.detective.title, { secret, id: titleId });
  if (!title) return null;
  const base = { titleId: title._id as string, title: title.title, year: title.year };
  if (title._id === day.titleId) {
    return {
      ...base,
      tmdbId: day.facts.id,
      poster: day.facts.poster,
      correct: true,
      feedback: solvedFeedback(day.facts),
    };
  }
  const facts = await loadTitleFacts(title.title, title.originalTitle ?? null, title.year);
  if (!facts) return null;
  const correct = facts.id === day.facts.id;
  return {
    ...base,
    tmdbId: facts.id,
    poster: facts.poster,
    correct,
    feedback: correct ? solvedFeedback(day.facts) : compareMovies(facts, day.facts),
  };
}

export async function guessMovie(date: string, titleId: string): Promise<DetectiveResult<DetectiveGuess>> {
  return guard(async () => {
    if (!playable(date)) return { ok: false, error: CLOSED };
    const day = await ensureDay(date);
    if (!day) return { ok: false, error: CLOSED };
    const { client, secret } = connect();
    const session = await playerSessionId();
    const progress = await client.query(api.detective.getProgress, { secret, date, session });
    const spent = (progress?.guesses.length ?? 0) + (progress?.hints.length ?? 0);
    if (progress?.solved || spent >= DETECTIVE_ATTEMPTS) return { ok: false, error: "Sprawa jest już zamknięta." };
    if (progress?.guesses.some((guess) => guess.titleId === titleId)) {
      return { ok: false, error: "Tego filmu użyto już w tej sprawie." };
    }
    const guess = await buildGuess(day, titleId, client, secret);
    if (!guess) return { ok: false, error: "Wybierz film z listy podpowiedzi." };
    const known = [...knownClues([guess], []).keys()];
    await client.mutation(api.detective.recordGuess, {
      secret,
      date,
      session,
      titleId: guess.titleId,
      tmdbId: guess.tmdbId,
      correct: guess.correct,
      known,
    });
    return {
      ok: true,
      data: {
        titleId: guess.titleId,
        title: guess.title,
        year: guess.year,
        poster: guess.poster,
        correct: guess.correct,
        feedback: guess.feedback,
      },
    };
  });
}

export async function hintCase(date: string): Promise<DetectiveResult<DetectiveHint>> {
  return guard(async () => {
    if (!playable(date)) return { ok: false, error: CLOSED };
    const day = await ensureDay(date);
    if (!day) return { ok: false, error: CLOSED };
    const { client, secret } = connect();
    const session = await playerSessionId();
    const progress = await client.query(api.detective.getProgress, { secret, date, session });
    const hint = pickHint(day.facts, progress?.known ?? []);
    if (!hint) return { ok: false, error: "Wszystkie poszlaki są już znane." };
    await client.mutation(api.detective.recordHint, { secret, date, session, key: hint.key });
    return { ok: true, data: hint };
  });
}

export async function revealCase(date: string): Promise<DetectiveResult<DetectiveAnswer>> {
  return guard(async () => {
    const { client, secret } = connect();
    const day = await client.query(api.detective.getDay, { secret, date });
    if (!day) return { ok: false, error: CLOSED };
    if (!playable(date)) return { ok: false, error: CLOSED };
    const session = await playerSessionId();
    const progress = await client.query(api.detective.getProgress, { secret, date, session });
    const spent = (progress?.guesses.length ?? 0) + (progress?.hints.length ?? 0);
    const finished = progress?.solved || spent >= DETECTIVE_ATTEMPTS;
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
