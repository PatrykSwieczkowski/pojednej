import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const titleModeValidator = v.union(v.literal("movies"), v.literal("games"), v.literal("music"));

export const categoryValidator = v.object({
  kind: v.union(
    v.literal("actor"),
    v.literal("director"),
    v.literal("animated"),
    v.literal("liveAction"),
    v.literal("studio"),
    v.literal("decade"),
    v.literal("era"),
    v.literal("genre"),
    v.literal("country"),
    v.literal("money"),
    v.literal("oscar"),
  ),
  value: v.string(),
  label: v.string(),
  image: v.optional(v.union(v.string(), v.null())),
});

export const factsValidator = v.object({
  id: v.number(),
  title: v.string(),
  englishTitle: v.optional(v.string()),
  year: v.union(v.number(), v.null()),
  poster: v.union(v.string(), v.null()),
  englishPoster: v.optional(v.union(v.string(), v.null())),
  genres: v.array(v.string()),
  countries: v.array(v.string()),
  directors: v.array(v.string()),
  animated: v.optional(v.boolean()),
  cast: v.array(v.object({ id: v.number(), name: v.string(), photo: v.optional(v.union(v.string(), v.null())) })),
  studios: v.optional(
    v.array(v.object({ id: v.number(), name: v.string(), logo: v.optional(v.union(v.string(), v.null())) })),
  ),
  revenue: v.union(v.number(), v.null()),
  directorPhotos: v.optional(v.array(v.union(v.string(), v.null()))),
  oscar: v.optional(v.boolean()),
});

const detectiveClueValidator = v.union(
  v.literal("year"),
  v.literal("genres"),
  v.literal("countries"),
  v.literal("studios"),
  v.literal("cast"),
  v.literal("media"),
  v.literal("revenue"),
);

const detectiveGuessValidator = v.object({ titleId: v.string(), tmdbId: v.number() });

const gridAttemptValidator = v.object({
  cell: v.number(),
  titleId: v.string(),
  tmdbId: v.number(),
  correct: v.boolean(),
  title: v.string(),
  englishTitle: v.optional(v.string()),
  year: v.number(),
  poster: v.union(v.string(), v.null()),
  englishPoster: v.optional(v.union(v.string(), v.null())),
});

export const sourceValidator = v.object({ label: v.string(), url: v.string() });

export const duelKind = v.union(v.literal("live"), v.literal("animated"));

export const duelSlot = v.object({
  id: v.number(),
  title: v.string(),
  englishTitle: v.optional(v.string()),
  poster: v.string(),
  englishPoster: v.optional(v.string()),
  value: v.number(),
  label: v.string(),
});

export const modeValidator = v.union(
  v.literal("movies"),
  v.literal("games"),
  v.literal("music"),
  v.literal("cast"),
  v.literal("plot"),
);

export default defineSchema({
  titles: defineTable({
    mode: titleModeValidator,
    title: v.string(),
    originalTitle: v.optional(v.string()),
    englishTitle: v.optional(v.string()),
    englishPoster: v.optional(v.string()),
    year: v.number(),
    platform: v.optional(v.string()),
    artist: v.optional(v.string()),
  }).index("by_mode", ["mode"]),

  puzzles: defineTable({
    mode: modeValidator,
    date: v.string(),
    titleId: v.id("titles"),
    frames: v.array(v.id("_storage")),
    lines: v.optional(v.array(v.string())),
    clues: v.optional(v.record(v.string(), v.string())),
    poster: v.optional(v.id("_storage")),
    source: v.optional(sourceValidator),
    sample: v.optional(v.boolean()),
  }).index("by_mode_date", ["mode", "date"]),

  plays: defineTable({
    puzzleId: v.id("puzzles"),
    player: v.string(),
    outcome: v.number(),
    wrong: v.optional(v.array(v.string())),
    counted: v.optional(v.boolean()),
  })
    .index("by_puzzle_player", ["puzzleId", "player"])
    .index("by_counted", ["counted"]),

  duelRuns: defineTable({
    score: v.number(),
    used: v.array(v.number()),
    question: v.string(),
    current: v.array(duelSlot),
    over: v.boolean(),
    named: v.boolean(),
    kind: v.optional(duelKind),
  }),

  gridDays: defineTable({
    date: v.string(),
    rows: v.array(categoryValidator),
    cols: v.array(categoryValidator),
  }).index("by_date", ["date"]),

  gridPicks: defineTable({
    date: v.string(),
    cell: v.number(),
    tmdbId: v.number(),
    count: v.number(),
  }).index("by_date_cell", ["date", "cell", "tmdbId"]),

  gridProgress: defineTable({
    date: v.string(),
    session: v.string(),
    attempts: v.array(gridAttemptValidator),
  })
    .index("by_date", ["date"])
    .index("by_date_session", ["date", "session"]),

  detectiveDays: defineTable({
    date: v.string(),
    titleId: v.id("titles"),
    facts: factsValidator,
  }).index("by_date", ["date"]),

  detectiveProgress: defineTable({
    date: v.string(),
    session: v.string(),
    guesses: v.array(detectiveGuessValidator),
    hints: v.array(detectiveClueValidator),
    known: v.array(detectiveClueValidator),
    solved: v.boolean(),
  }).index("by_date_session", ["date", "session"]),

  duelScores: defineTable({
    name: v.string(),
    score: v.number(),
    runId: v.id("duelRuns"),
    kind: v.optional(duelKind),
  }).index("by_kind_score", ["kind", "score"]),

  puzzleStats: defineTable({
    puzzleId: v.id("puzzles"),
    shard: v.optional(v.number()),
    counts: v.array(v.number()),
    wrong: v.optional(v.record(v.string(), v.number())),
  }).index("by_puzzle", ["puzzleId"]),
});
