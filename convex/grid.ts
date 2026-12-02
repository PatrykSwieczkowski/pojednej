import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertSecret } from "./admin";
import { categoryValidator } from "./schema";

function checkCell(cell: number, cells: number) {
  if (!Number.isInteger(cell) || cell < 0 || cell >= cells) throw new ConvexError("Nie ma takiej kratki.");
}

export const getBoard = query({
  args: { secret: v.string(), date: v.string() },
  handler: async (ctx, { secret, date }) => {
    assertSecret(secret);
    return await ctx.db
      .query("gridDays")
      .withIndex("by_date", (q) => q.eq("date", date))
      .unique();
  },
});

export const getProgress = query({
  args: { secret: v.string(), date: v.string(), session: v.string() },
  handler: async (ctx, { secret, date, session }) => {
    assertSecret(secret);
    return await ctx.db
      .query("gridProgress")
      .withIndex("by_date_session", (q) => q.eq("date", date).eq("session", session))
      .unique();
  },
});

export const hasProgress = query({
  args: { secret: v.string(), date: v.string() },
  handler: async (ctx, { secret, date }) => {
    assertSecret(secret);
    const progress = await ctx.db
      .query("gridProgress")
      .withIndex("by_date", (q) => q.eq("date", date))
      .take(1);
    const picks = await ctx.db
      .query("gridPicks")
      .withIndex("by_date_cell", (q) => q.eq("date", date))
      .take(1);
    return progress.length > 0 || picks.length > 0;
  },
});

export const listBoards = query({
  args: { secret: v.string(), from: v.string(), to: v.string() },
  handler: async (ctx, { secret, from, to }) => {
    assertSecret(secret);
    return await ctx.db
      .query("gridDays")
      .withIndex("by_date", (q) => q.gte("date", from).lte("date", to))
      .collect();
  },
});

export const saveBoard = mutation({
  args: {
    secret: v.string(),
    date: v.string(),
    rows: v.array(categoryValidator),
    cols: v.array(categoryValidator),
    replace: v.boolean(),
  },
  handler: async (ctx, { secret, date, rows, cols, replace }) => {
    assertSecret(secret);
    if (rows.length !== cols.length || ![2, 3].includes(rows.length)) {
      throw new ConvexError("Plansza musi mieć 2 albo 3 wiersze i tyle samo kolumn.");
    }
    const existing = await ctx.db
      .query("gridDays")
      .withIndex("by_date", (q) => q.eq("date", date))
      .unique();
    if (existing && !replace) return existing;
    if (existing) {
      const picks = await ctx.db
        .query("gridPicks")
        .withIndex("by_date_cell", (q) => q.eq("date", date))
        .take(1);
      const progress = await ctx.db
        .query("gridProgress")
        .withIndex("by_date", (q) => q.eq("date", date))
        .take(1);
      if (picks.length || progress.length)
        throw new ConvexError("Ktoś już gra na tej planszy, nie można jej przelosować.");
      await ctx.db.patch(existing._id, { rows, cols });
      return (await ctx.db.get(existing._id))!;
    }
    const id = await ctx.db.insert("gridDays", { date, rows, cols });
    return (await ctx.db.get(id))!;
  },
});

export const recordAttempt = mutation({
  args: {
    secret: v.string(),
    date: v.string(),
    session: v.string(),
    cell: v.number(),
    titleId: v.string(),
    tmdbId: v.number(),
    correct: v.boolean(),
    title: v.string(),
    englishTitle: v.optional(v.string()),
    year: v.number(),
    poster: v.union(v.string(), v.null()),
    englishPoster: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (
    ctx,
    { secret, date, session, cell, titleId, tmdbId, correct, title, englishTitle, year, poster, englishPoster },
  ) => {
    assertSecret(secret);
    const board = await ctx.db
      .query("gridDays")
      .withIndex("by_date", (q) => q.eq("date", date))
      .unique();
    if (!board) throw new ConvexError("Nie ma takiej planszy.");
    const cells = board.rows.length * board.cols.length;
    checkCell(cell, cells);
    const progress = await ctx.db
      .query("gridProgress")
      .withIndex("by_date_session", (q) => q.eq("date", date).eq("session", session))
      .unique();
    const attempts = progress?.attempts ?? [];
    if (attempts.length >= cells) throw new ConvexError("Wykorzystano już wszystkie próby.");
    if (attempts.some((attempt) => attempt.titleId === titleId || attempt.tmdbId === tmdbId)) {
      throw new ConvexError("Tego filmu użyto już w tej grze.");
    }
    if (attempts.some((attempt) => attempt.cell === cell && attempt.correct)) {
      throw new ConvexError("Ta kratka jest już wypełniona.");
    }
    const next = [
      ...attempts,
      {
        cell,
        titleId,
        tmdbId,
        correct,
        title,
        ...(englishTitle ? { englishTitle } : {}),
        year,
        poster,
        ...(englishPoster ? { englishPoster } : {}),
      },
    ];
    if (progress) await ctx.db.patch(progress._id, { attempts: next });
    else await ctx.db.insert("gridProgress", { date, session, attempts: next });
    if (!correct) return next;
    const existing = await ctx.db
      .query("gridPicks")
      .withIndex("by_date_cell", (q) => q.eq("date", date).eq("cell", cell).eq("tmdbId", tmdbId))
      .unique();
    if (existing) await ctx.db.patch(existing._id, { count: existing.count + 1 });
    else await ctx.db.insert("gridPicks", { date, cell, tmdbId, count: 1 });
    return next;
  },
});

export const cellStats = query({
  args: { secret: v.string(), date: v.string() },
  handler: async (ctx, { secret, date }) => {
    assertSecret(secret);
    const picks = await ctx.db
      .query("gridPicks")
      .withIndex("by_date_cell", (q) => q.eq("date", date))
      .collect();
    return picks.map((pick) => ({ cell: pick.cell, tmdbId: pick.tmdbId, count: pick.count }));
  },
});
