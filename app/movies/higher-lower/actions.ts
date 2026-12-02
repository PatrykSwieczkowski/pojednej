"use server";

import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { answer, begin, isQuestion, reveal, type PublicRound, type RunState, type Slot } from "@/lib/duelGame";
import { isDuelKind, type DuelKind } from "@/lib/duel";
import { cleanName, qualifies } from "@/lib/duelName";
import { loadDuelPool } from "@/lib/duelPool";

export type DuelResult<T> = { ok: true; data: T } | { ok: false; error: string };

export type DuelStart = { runId: string; round: PublicRound };

export type DuelAnswer = {
  correct: boolean;
  values: [string, string];
  score: number;
  next: PublicRound | null;
  ranked: boolean;
};

const BROKEN = "Nie udało się połączyć z grą. Spróbuj ponownie za chwilę.";

export async function prepareDuelPools() {
  await Promise.all([loadDuelPool("live"), loadDuelPool("animated")]);
}

function connect() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const secret = process.env.ADMIN_SECRET;
  if (!url || !secret) throw new Error("missing configuration");
  return { client: new ConvexHttpClient(url), secret };
}

async function guard<T>(work: () => Promise<DuelResult<T>>): Promise<DuelResult<T>> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ConvexError && !String(error.data).includes("Brak dostępu")) {
      return { ok: false, error: String(error.data) };
    }
    return { ok: false, error: BROKEN };
  }
}

function stateOf(run: { score: number; used: number[]; question: string; current: Slot[]; over: boolean }) {
  if (!isQuestion(run.question) || run.current.length !== 2) return null;
  const state: RunState = {
    score: run.score,
    used: run.used,
    question: run.question,
    current: [run.current[0], run.current[1]],
    over: run.over,
  };
  return state;
}

export async function startDuel(requested: DuelKind = "live"): Promise<DuelResult<DuelStart>> {
  const kind = isDuelKind(requested) ? requested : "live";
  return guard(async () => {
    const pool = await loadDuelPool(kind);
    const state = begin(pool);
    const round = state && reveal(state);
    if (!state || !round) return { ok: false, error: "Nie udało się wczytać filmów. Spróbuj ponownie za kilka minut." };
    const { client, secret } = connect();
    const runId = await client.mutation(api.duel.createRun, { secret, kind, ...state });
    return { ok: true, data: { runId, round } };
  });
}

export async function answerDuel(runId: string, index: number): Promise<DuelResult<DuelAnswer>> {
  return guard(async () => {
    const { client, secret } = connect();
    const run = await client.query(api.duel.getRun, { secret, id: runId });
    const state = run && stateOf(run);
    if (!run || !state || state.over) return { ok: false, error: "Ta gra już się skończyła. Zacznij nową." };
    const kind = run.kind ?? "live";
    const pool = await loadDuelPool(kind);
    const result = answer(pool, state, index);
    if (!result) return { ok: false, error: "Ta gra już się skończyła. Zacznij nową." };
    const finished = result.state.over;
    const next = finished ? null : reveal(result.state);
    await client.mutation(api.duel.saveRun, {
      secret,
      id: run._id as Id<"duelRuns">,
      expectedScore: state.score,
      expectedIds: state.current.map((item) => item.id),
      ...result.state,
    });
    const board = finished ? await client.query(api.duel.leaderboard, { kind }) : [];
    return {
      ok: true,
      data: {
        correct: result.correct,
        values: result.values,
        score: result.state.score,
        next,
        ranked: finished && qualifies(result.state.score, board),
      },
    };
  });
}

export async function saveDuelName(runId: string, name: string): Promise<DuelResult<string>> {
  return guard(async () => {
    const clean = cleanName(name);
    if (!clean.ok) return { ok: false, error: clean.error };
    const { client, secret } = connect();
    const run = await client.query(api.duel.getRun, { secret, id: runId });
    if (!run) return { ok: false, error: "Ta gra już nie istnieje." };
    const id = await client.mutation(api.duel.submitScore, {
      secret,
      runId: run._id as Id<"duelRuns">,
      name: clean.name,
    });
    return { ok: true, data: id };
  });
}
