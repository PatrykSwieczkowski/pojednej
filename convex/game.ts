import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query, type QueryCtx } from "./_generated/server";
import { modeValidator, titleModeValidator } from "./schema";
import { isIsoDate, puzzleNumber, warsawDate } from "../lib/date";
import { availableHints } from "../lib/hints";
import { ALL_MODES, shownLines } from "../lib/modes";

const MAX_FRAMES = 6;
const OUTCOMES = MAX_FRAMES + 1;
const COUNT_BATCH = 500;
const PLAYER = /^[A-Za-z0-9-]{8,64}$/;
const TITLE_ID = /^[a-z0-9]{10,64}$/;

const attemptsValidator = v.array(v.union(v.string(), v.null()));

function outcomeOf(titleId: Id<"titles">, attempts: (string | null)[]) {
  const index = attempts.indexOf(titleId);
  if (index >= 0 && index < MAX_FRAMES) return index;
  return attempts.length >= MAX_FRAMES ? MAX_FRAMES : null;
}

async function publishedPuzzle(ctx: QueryCtx, mode: Doc<"puzzles">["mode"], date: string) {
  if (!isIsoDate(date) || date > warsawDate(new Date())) return null;
  return await ctx.db
    .query("puzzles")
    .withIndex("by_mode_date", (q) => q.eq("mode", mode).eq("date", date))
    .unique();
}

async function frameUrls(ctx: QueryCtx, frames: Id<"_storage">[]) {
  return await Promise.all(
    frames.map(async (frame) => {
      const [url, meta] = await Promise.all([ctx.storage.getUrl(frame), ctx.db.system.get(frame)]);
      return { url: url ?? "", svg: meta?.contentType === "image/svg+xml" };
    }),
  );
}

export const titles = query({
  args: { mode: titleModeValidator },
  handler: async (ctx, { mode }) => {
    const rows = await ctx.db
      .query("titles")
      .withIndex("by_mode", (q) => q.eq("mode", mode))
      .collect();
    return rows.map((row) => ({
      id: row._id as string,
      title: row.title,
      originalTitle: row.originalTitle,
      englishTitle: row.englishTitle,
      year: row.year,
      platform: row.platform,
      artist: row.artist,
    }));
  },
});

export const puzzle = query({
  args: { mode: modeValidator, date: v.string(), revealed: v.number() },
  handler: async (ctx, { mode, date, revealed }) => {
    const found = await publishedPuzzle(ctx, mode, date);
    if (!found) return null;
    const count = Math.max(1, Math.min(MAX_FRAMES, Math.floor(revealed)));
    const title = await ctx.db.get(found.titleId);
    return {
      hints: title ? availableHints(mode, title, found.clues).map((hint) => hint.label) : [],
      date: found.date,
      number: puzzleNumber(found.date),
      sample: found.sample ?? false,
      frames: await frameUrls(ctx, found.frames.slice(0, count)),
      lines: found.lines?.slice(0, shownLines(mode, count, found.lines.length)) ?? [],
      lineTotal: found.lines?.length ?? 0,
    };
  },
});

export const hint = query({
  args: { mode: modeValidator, date: v.string(), index: v.number() },
  handler: async (ctx, { mode, date, index }) => {
    const found = await publishedPuzzle(ctx, mode, date);
    if (!found) return null;
    const title = await ctx.db.get(found.titleId);
    if (!title) return null;
    return availableHints(mode, title, found.clues)[Math.floor(index)] ?? null;
  },
});

export const checkGuess = query({
  args: { mode: modeValidator, date: v.string(), titleId: v.string() },
  handler: async (ctx, { mode, date, titleId }) => {
    const found = await publishedPuzzle(ctx, mode, date);
    if (!found) return { correct: false };
    return { correct: found.titleId === titleId };
  },
});

export const result = query({
  args: {
    mode: modeValidator,
    date: v.string(),
    attempts: attemptsValidator,
  },
  handler: async (ctx, { mode, date, attempts }) => {
    const found = await publishedPuzzle(ctx, mode, date);
    if (!found) return null;
    const solved = attempts.includes(found.titleId);
    if (!solved && attempts.length < MAX_FRAMES) return null;
    const title = await ctx.db.get(found.titleId);
    if (!title) return null;
    return {
      titleId: title._id as string,
      title: title.title,
      originalTitle: title.originalTitle,
      englishTitle: title.englishTitle,
      englishPoster: title.englishPoster ? `https://image.tmdb.org/t/p/w500${title.englishPoster}` : null,
      year: title.year,
      platform: title.platform,
      artist: title.artist,
      poster: found.poster ? (await frameUrls(ctx, [found.poster]))[0] : null,
      frames: await frameUrls(ctx, found.frames),
      lines: found.lines ?? [],
      source: found.source ?? null,
    };
  },
});

export const recordPlay = mutation({
  args: { mode: modeValidator, date: v.string(), player: v.string(), attempts: attemptsValidator },
  handler: async (ctx, { mode, date, player, attempts }) => {
    if (!PLAYER.test(player) || attempts.length > MAX_FRAMES) return false;
    const found = await publishedPuzzle(ctx, mode, date);
    if (!found) return false;
    const outcome = outcomeOf(found.titleId, attempts);
    if (outcome === null) return false;
    const seen = await ctx.db
      .query("plays")
      .withIndex("by_puzzle_player", (q) => q.eq("puzzleId", found._id).eq("player", player))
      .unique();
    if (seen) return false;
    const wrong = attempts
      .filter((id): id is string => id !== null && id !== found.titleId && TITLE_ID.test(id))
      .slice(0, MAX_FRAMES);
    await ctx.db.insert("plays", { puzzleId: found._id, player, outcome, wrong, counted: false });
    return true;
  },
});

export const countPlays = internalMutation({
  args: {},
  handler: async (ctx) => {
    const batch = await ctx.db
      .query("plays")
      .withIndex("by_counted", (q) => q.eq("counted", false))
      .take(COUNT_BATCH);
    const added = new Map<Id<"puzzles">, { counts: number[]; wrong: Record<string, number> }>();
    for (const play of batch) {
      const entry = added.get(play.puzzleId) ?? { counts: Array.from({ length: OUTCOMES }, () => 0), wrong: {} };
      entry.counts[play.outcome]++;
      for (const id of play.wrong ?? []) entry.wrong[id] = (entry.wrong[id] ?? 0) + 1;
      added.set(play.puzzleId, entry);
      await ctx.db.patch(play._id, { counted: true });
    }
    for (const [puzzleId, extra] of added) {
      const stats = await ctx.db
        .query("puzzleStats")
        .withIndex("by_puzzle", (q) => q.eq("puzzleId", puzzleId))
        .first();
      const counts = Array.from({ length: OUTCOMES }, (_, index) => (stats?.counts[index] ?? 0) + extra.counts[index]);
      const wrong = { ...(stats?.wrong ?? {}) };
      for (const [id, count] of Object.entries(extra.wrong)) wrong[id] = (wrong[id] ?? 0) + count;
      if (stats) await ctx.db.patch(stats._id, { counts, wrong });
      else await ctx.db.insert("puzzleStats", { puzzleId, counts, wrong });
    }
    if (batch.length === COUNT_BATCH) await ctx.scheduler.runAfter(0, internal.game.countPlays, {});
    return batch.length;
  },
});

export const distribution = query({
  args: { mode: modeValidator, date: v.string(), player: v.optional(v.string()) },
  handler: async (ctx, { mode, date, player }) => {
    const found = await publishedPuzzle(ctx, mode, date);
    if (!found) return null;
    const rows = await ctx.db
      .query("puzzleStats")
      .withIndex("by_puzzle", (q) => q.eq("puzzleId", found._id))
      .collect();
    const counts = Array.from({ length: OUTCOMES }, (_, index) =>
      rows.reduce((sum, row) => sum + (row.counts[index] ?? 0), 0),
    );
    if (player && PLAYER.test(player)) {
      const mine = await ctx.db
        .query("plays")
        .withIndex("by_puzzle_player", (q) => q.eq("puzzleId", found._id).eq("player", player))
        .unique();
      if (mine && mine.counted === false) counts[mine.outcome]++;
    }
    const total = counts.reduce((sum, count) => sum + count, 0);
    const wrong = new Map<string, number>();
    for (const row of rows)
      for (const [id, count] of Object.entries(row.wrong ?? {})) wrong.set(id, (wrong.get(id) ?? 0) + count);
    const [topId, topCount] = [...wrong.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
    const topTitleId = topId ? ctx.db.normalizeId("titles", topId) : null;
    const topTitle = topTitleId ? await ctx.db.get(topTitleId) : null;
    const mistake =
      topTitle && topCount && total > 0
        ? { title: topTitle.title, percent: Math.round((topCount / total) * 100) }
        : null;
    return { counts, total, mistake };
  },
});

export const available = query({
  args: { date: v.string() },
  handler: async (ctx, { date }) => {
    const found = await Promise.all(
      ALL_MODES.map(async (mode) => ((await publishedPuzzle(ctx, mode, date)) ? mode : null)),
    );
    return found.filter((mode) => mode !== null);
  },
});

export const archive = query({
  args: { mode: modeValidator },
  handler: async (ctx, { mode }) => {
    const today = warsawDate(new Date());
    const rows = await ctx.db
      .query("puzzles")
      .withIndex("by_mode_date", (q) => q.eq("mode", mode).lte("date", today))
      .order("desc")
      .collect();
    return rows.map((row) => ({ date: row.date, number: puzzleNumber(row.date) }));
  },
});
