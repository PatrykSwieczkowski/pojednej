import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertSecret } from "./admin";
import { factsValidator } from "./schema";

const RECENT_DAYS = 365;

export const getDay = query({
  args: { secret: v.string(), date: v.string() },
  handler: async (ctx, { secret, date }) => {
    assertSecret(secret);
    return await ctx.db
      .query("detectiveDays")
      .withIndex("by_date", (q) => q.eq("date", date))
      .unique();
  },
});

export const recentAnswers = query({
  args: { secret: v.string() },
  handler: async (ctx, { secret }) => {
    assertSecret(secret);
    const days = await ctx.db.query("detectiveDays").withIndex("by_date").order("desc").take(RECENT_DAYS);
    return days.map((day) => day.facts.id);
  },
});

export const title = query({
  args: { secret: v.string(), id: v.string() },
  handler: async (ctx, { secret, id }) => {
    assertSecret(secret);
    const titleId = ctx.db.normalizeId("titles", id);
    const found = titleId ? await ctx.db.get(titleId) : null;
    return found && found.mode === "movies" ? found : null;
  },
});

export const createDay = mutation({
  args: { secret: v.string(), date: v.string(), titleId: v.id("titles"), facts: factsValidator },
  handler: async (ctx, { secret, date, titleId, facts }) => {
    assertSecret(secret);
    const existing = await ctx.db
      .query("detectiveDays")
      .withIndex("by_date", (q) => q.eq("date", date))
      .unique();
    if (existing) return existing;
    const id = await ctx.db.insert("detectiveDays", { date, titleId, facts });
    return (await ctx.db.get(id))!;
  },
});
