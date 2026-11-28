import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { modeValidator } from "./schema";
import { isIsoDate, puzzleNumber, warsawDate } from "../lib/date";

const MAX_FRAMES = 6;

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
  args: { mode: modeValidator },
  handler: async (ctx, { mode }) => {
    const rows = await ctx.db
      .query("titles")
      .withIndex("by_mode", (q) => q.eq("mode", mode))
      .collect();
    return rows.map((row) => ({
      id: row._id as string,
      title: row.title,
      originalTitle: row.originalTitle,
      year: row.year,
      platform: row.platform,
    }));
  },
});

export const puzzle = query({
  args: { mode: modeValidator, date: v.string(), revealed: v.number() },
  handler: async (ctx, { mode, date, revealed }) => {
    const found = await publishedPuzzle(ctx, mode, date);
    if (!found) return null;
    const count = Math.max(1, Math.min(MAX_FRAMES, Math.floor(revealed)));
    return {
      date: found.date,
      number: puzzleNumber(found.date),
      sample: found.sample ?? false,
      frames: await frameUrls(ctx, found.frames.slice(0, count)),
    };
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
    attempts: v.array(v.union(v.string(), v.null())),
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
      year: title.year,
      platform: title.platform,
      poster: found.poster ? (await frameUrls(ctx, [found.poster]))[0] : null,
      frames: await frameUrls(ctx, found.frames),
    };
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
