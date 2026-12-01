import { ConvexError, v } from "convex/values";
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

export const getProgress = query({
  args: { secret: v.string(), date: v.string(), session: v.string() },
  handler: async (ctx, { secret, date, session }) => {
    assertSecret(secret);
    return await ctx.db
      .query("detectiveProgress")
      .withIndex("by_date_session", (q) => q.eq("date", date).eq("session", session))
      .unique();
  },
});

export const hasProgress = query({
  args: { secret: v.string(), date: v.string() },
  handler: async (ctx, { secret, date }) => {
    assertSecret(secret);
    const progress = await ctx.db
      .query("detectiveProgress")
      .withIndex("by_date_session", (q) => q.eq("date", date))
      .take(1);
    return progress.length > 0;
  },
});

export const recordGuess = mutation({
  args: {
    secret: v.string(),
    date: v.string(),
    session: v.string(),
    titleId: v.string(),
    tmdbId: v.number(),
    correct: v.boolean(),
    known: v.array(
      v.union(
        v.literal("year"),
        v.literal("genres"),
        v.literal("countries"),
        v.literal("studios"),
        v.literal("cast"),
        v.literal("media"),
        v.literal("revenue"),
      ),
    ),
  },
  handler: async (ctx, { secret, date, session, titleId, tmdbId, correct, known }) => {
    assertSecret(secret);
    const progress = await ctx.db
      .query("detectiveProgress")
      .withIndex("by_date_session", (q) => q.eq("date", date).eq("session", session))
      .unique();
    const guesses = progress?.guesses ?? [];
    const hints = progress?.hints ?? [];
    if (progress?.solved || guesses.length + hints.length >= 8) throw new ConvexError("Sprawa jest już zamknięta.");
    if (guesses.some((guess) => guess.titleId === titleId || guess.tmdbId === tmdbId)) {
      throw new ConvexError("Tego filmu użyto już w tej sprawie.");
    }
    const nextGuesses = [...guesses, { titleId, tmdbId }];
    const nextKnown = [...new Set([...(progress?.known ?? []), ...known])];
    const next = {
      guesses: nextGuesses,
      hints,
      known: nextKnown,
      solved: correct,
    };
    if (progress) await ctx.db.patch(progress._id, next);
    else await ctx.db.insert("detectiveProgress", { date, session, ...next });
    return next;
  },
});

export const recordHint = mutation({
  args: {
    secret: v.string(),
    date: v.string(),
    session: v.string(),
    key: v.union(
      v.literal("year"),
      v.literal("genres"),
      v.literal("countries"),
      v.literal("studios"),
      v.literal("cast"),
      v.literal("media"),
      v.literal("revenue"),
    ),
  },
  handler: async (ctx, { secret, date, session, key }) => {
    assertSecret(secret);
    const progress = await ctx.db
      .query("detectiveProgress")
      .withIndex("by_date_session", (q) => q.eq("date", date).eq("session", session))
      .unique();
    const guesses = progress?.guesses ?? [];
    const hints = progress?.hints ?? [];
    if (progress?.solved || guesses.length + hints.length >= 8) throw new ConvexError("Sprawa jest już zamknięta.");
    if (hints.includes(key) || progress?.known.includes(key)) {
      throw new ConvexError("Ta wskazówka jest już znana.");
    }
    const next = { guesses, hints: [...hints, key], known: [...(progress?.known ?? []), key], solved: false };
    if (progress) await ctx.db.patch(progress._id, next);
    else await ctx.db.insert("detectiveProgress", { date, session, ...next });
    return next;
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

export const replaceDay = mutation({
  args: { secret: v.string(), date: v.string(), titleId: v.id("titles"), facts: factsValidator },
  handler: async (ctx, { secret, date, titleId, facts }) => {
    assertSecret(secret);
    const progress = await ctx.db
      .query("detectiveProgress")
      .withIndex("by_date_session", (q) => q.eq("date", date))
      .take(1);
    if (progress.length) throw new ConvexError("Ktoś już rozpoczął tę sprawę, nie można zmienić filmu.");
    const existing = await ctx.db
      .query("detectiveDays")
      .withIndex("by_date", (q) => q.eq("date", date))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { titleId, facts });
      return (await ctx.db.get(existing._id))!;
    }
    const id = await ctx.db.insert("detectiveDays", { date, titleId, facts });
    return (await ctx.db.get(id))!;
  },
});
