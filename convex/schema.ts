import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const modeValidator = v.union(v.literal("movies"), v.literal("games"));

export default defineSchema({
  titles: defineTable({
    mode: modeValidator,
    title: v.string(),
    originalTitle: v.optional(v.string()),
    year: v.number(),
    platform: v.optional(v.string()),
  }).index("by_mode", ["mode"]),

  puzzles: defineTable({
    mode: modeValidator,
    date: v.string(),
    titleId: v.id("titles"),
    frames: v.array(v.id("_storage")),
    poster: v.optional(v.id("_storage")),
    sample: v.optional(v.boolean()),
  }).index("by_mode_date", ["mode", "date"]),
});
