import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { QueryCtx } from "./_generated/server";
import { internalMutation, mutation, query } from "./_generated/server";
import { assertSecret } from "./admin";
import { duelKind, duelSlot } from "./schema";
import type { DuelKind } from "../lib/duel";
import { LEADERBOARD_SIZE, cleanName, qualifies } from "../lib/duelName";

const RUN_TTL_MS = 24 * 60 * 60 * 1000;
const CLEANUP_BATCH = 500;
const BOARD_SCAN = 100;

const stateFields = {
  score: v.number(),
  used: v.array(v.number()),
  question: v.string(),
  current: v.array(duelSlot),
  over: v.boolean(),
};

async function board(ctx: QueryCtx, kind: DuelKind) {
  const scan = (value: DuelKind | undefined) =>
    ctx.db
      .query("duelScores")
      .withIndex("by_kind_score", (q) => q.eq("kind", value))
      .order("desc")
      .take(BOARD_SCAN);
  const rows = [...(await scan(kind)), ...(kind === "live" ? await scan(undefined) : [])];
  return rows.sort((a, b) => b.score - a.score || a._creationTime - b._creationTime).slice(0, LEADERBOARD_SIZE);
}

export const createRun = mutation({
  args: { secret: v.string(), kind: duelKind, ...stateFields },
  handler: async (ctx, { secret, ...state }) => {
    assertSecret(secret);
    return await ctx.db.insert("duelRuns", { ...state, named: false });
  },
});

export const getRun = query({
  args: { secret: v.string(), id: v.string() },
  handler: async (ctx, { secret, id }) => {
    assertSecret(secret);
    const runId = ctx.db.normalizeId("duelRuns", id);
    return runId ? await ctx.db.get(runId) : null;
  },
});

export const saveRun = mutation({
  args: {
    secret: v.string(),
    id: v.id("duelRuns"),
    expectedScore: v.number(),
    expectedIds: v.array(v.number()),
    ...stateFields,
  },
  handler: async (ctx, { secret, id, expectedScore, expectedIds, ...state }) => {
    assertSecret(secret);
    const run = await ctx.db.get(id);
    if (!run || run.over) throw new ConvexError("Ta gra już się skończyła.");
    const ids = run.current.map((item) => item.id);
    if (run.score !== expectedScore || ids.join(",") !== expectedIds.join(",")) {
      throw new ConvexError("Ta odpowiedź została już policzona.");
    }
    await ctx.db.patch(id, state);
  },
});

export const leaderboard = query({
  args: { kind: v.optional(duelKind) },
  handler: async (ctx, { kind }) => {
    const rows = await board(ctx, kind ?? "live");
    return rows.map((row) => ({ id: row._id as string, name: row.name, score: row.score }));
  },
});

export const submitScore = mutation({
  args: { secret: v.string(), runId: v.id("duelRuns"), name: v.string() },
  handler: async (ctx, { secret, runId, name }) => {
    assertSecret(secret);
    const run = await ctx.db.get(runId);
    if (!run || !run.over) throw new ConvexError("Najpierw dokończ grę.");
    if (run.named) throw new ConvexError("Ten wynik jest już w rankingu.");
    const clean = cleanName(name);
    if (!clean.ok) throw new ConvexError(clean.error);
    const kind = run.kind ?? "live";
    if (!qualifies(run.score, await board(ctx, kind))) throw new ConvexError("Ten wynik nie mieści się już w top 10.");
    const id = await ctx.db.insert("duelScores", { name: clean.name, score: run.score, runId, kind });
    await ctx.db.patch(runId, { named: true });
    return id as string;
  },
});

export const cleanupRuns = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query("duelRuns")
      .withIndex("by_creation_time", (q) => q.lt("_creationTime", Date.now() - RUN_TTL_MS))
      .take(CLEANUP_BATCH);
    for (const run of old) await ctx.db.delete(run._id);
    if (old.length === CLEANUP_BATCH) await ctx.scheduler.runAfter(0, internal.duel.cleanupRuns, {});
    return old.length;
  },
});
