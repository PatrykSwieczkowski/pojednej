import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertSecret } from "./admin";
import { categoryValidator } from "./schema";

const CELLS = 9;

function checkCell(cell: number) {
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS) throw new ConvexError("Nie ma takiej kratki.");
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
    if (rows.length !== 3 || cols.length !== 3) throw new ConvexError("Plansza musi mieć 3 wiersze i 3 kolumny.");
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
      if (picks.length) throw new ConvexError("Ktoś już gra na tej planszy, nie można jej przelosować.");
      await ctx.db.patch(existing._id, { rows, cols });
      return (await ctx.db.get(existing._id))!;
    }
    const id = await ctx.db.insert("gridDays", { date, rows, cols });
    return (await ctx.db.get(id))!;
  },
});

export const recordPick = mutation({
  args: { secret: v.string(), date: v.string(), cell: v.number(), tmdbId: v.number() },
  handler: async (ctx, { secret, date, cell, tmdbId }) => {
    assertSecret(secret);
    checkCell(cell);
    const existing = await ctx.db
      .query("gridPicks")
      .withIndex("by_date_cell", (q) => q.eq("date", date).eq("cell", cell).eq("tmdbId", tmdbId))
      .unique();
    if (existing) await ctx.db.patch(existing._id, { count: existing.count + 1 });
    else await ctx.db.insert("gridPicks", { date, cell, tmdbId, count: 1 });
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
