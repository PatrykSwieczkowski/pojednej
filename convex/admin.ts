import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { modeValidator, sourceValidator, titleModeValidator } from "./schema";
import { isIsoDate, puzzleNumber, warsawDate } from "../lib/date";
import { cleanClues } from "../lib/hints";
import { ALL_MODES, MODES, lineCount, titleMode } from "../lib/modes";
import type { TitleMode } from "../lib/search";

const FRAME_COUNT = 6;
const LINE_LIMIT = 160;

function sameText(a: string, b: string) {
  let difference = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    difference |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return difference === 0;
}

export function assertSecret(secret: string) {
  const expected = process.env.ADMIN_SECRET;
  if (!expected || expected.length < 16 || !sameText(secret, expected)) {
    throw new ConvexError("Brak dostępu do panelu admina.");
  }
}

async function storageUrl(ctx: QueryCtx, id: Id<"_storage"> | undefined) {
  if (!id) return null;
  const [url, meta] = await Promise.all([ctx.storage.getUrl(id), ctx.db.system.get(id)]);
  return url ? { id, url, svg: meta?.contentType === "image/svg+xml" } : null;
}

function summary(puzzle: Doc<"puzzles">, title: Doc<"titles"> | null, today: string) {
  return {
    id: puzzle._id,
    mode: puzzle.mode,
    date: puzzle.date,
    number: puzzleNumber(puzzle.date),
    titleId: puzzle.titleId as string,
    title: title?.title ?? "Brak tytułu",
    year: title?.year ?? null,
    frameCount: MODES[puzzle.mode].view === "lines" ? (puzzle.lines?.length ?? 0) : puzzle.frames.length,
    hasPoster: Boolean(puzzle.poster),
    sample: puzzle.sample ?? false,
    published: puzzle.date <= today,
  };
}

async function playerCounts(ctx: QueryCtx, puzzleId: Id<"puzzles">) {
  const rows = await ctx.db
    .query("puzzleStats")
    .withIndex("by_puzzle", (q) => q.eq("puzzleId", puzzleId))
    .collect();
  const players = rows.reduce((sum, row) => sum + row.counts.reduce((a, b) => a + b, 0), 0);
  const solved = rows.reduce((sum, row) => sum + row.counts.slice(0, 6).reduce((a, b) => a + b, 0), 0);
  return { players, solved, solvedPercent: players ? Math.round((solved / players) * 100) : null };
}

export const overview = query({
  args: { secret: v.string() },
  handler: async (ctx, { secret }) => {
    assertSecret(secret);
    const today = warsawDate(new Date());
    const puzzles = await ctx.db.query("puzzles").collect();
    const titles = await ctx.db.query("titles").collect();
    const byMode = (mode: Doc<"puzzles">["mode"]) => {
      const dates = new Set(puzzles.filter((puzzle) => puzzle.mode === mode).map((puzzle) => puzzle.date));
      const upcoming = [...dates].filter((date) => date > today).sort();
      return {
        total: dates.size,
        scheduled: upcoming.length,
        hasToday: dates.has(today),
        lastScheduled: upcoming.at(-1) ?? (dates.has(today) ? today : null),
        titles: titles.filter((title) => title.mode === titleMode(mode)).length,
        dates: [...dates].filter((date) => date >= today).sort(),
      };
    };
    return {
      today,
      movies: byMode("movies"),
      cast: byMode("cast"),
      plot: byMode("plot"),
      games: byMode("games"),
      music: byMode("music"),
    };
  },
});

export const listPuzzles = query({
  args: { secret: v.string(), mode: modeValidator },
  handler: async (ctx, { secret, mode }) => {
    assertSecret(secret);
    const today = warsawDate(new Date());
    const puzzles = await ctx.db
      .query("puzzles")
      .withIndex("by_mode_date", (q) => q.eq("mode", mode))
      .order("desc")
      .collect();
    return await Promise.all(
      puzzles.map(async (puzzle) => ({
        ...summary(puzzle, await ctx.db.get(puzzle.titleId), today),
        ...(await playerCounts(ctx, puzzle._id)),
      })),
    );
  },
});

export const getPuzzle = query({
  args: { secret: v.string(), id: v.id("puzzles") },
  handler: async (ctx, { secret, id }) => {
    assertSecret(secret);
    const puzzle = await ctx.db.get(id);
    if (!puzzle) return null;
    const title = await ctx.db.get(puzzle.titleId);
    return {
      ...summary(puzzle, title, warsawDate(new Date())),
      titleId: puzzle.titleId,
      frames: await Promise.all(puzzle.frames.map((frame) => storageUrl(ctx, frame))),
      lines: puzzle.lines ?? [],
      clues: puzzle.clues ?? {},
      poster: await storageUrl(ctx, puzzle.poster),
      source: puzzle.source ?? null,
    };
  },
});

export const generateUploadUrl = mutation({
  args: { secret: v.string() },
  handler: async (ctx, { secret }) => {
    assertSecret(secret);
    return await ctx.storage.generateUploadUrl();
  },
});

function cleanSource(source: { label: string; url: string } | undefined) {
  if (!source) return undefined;
  const label = source.label.trim();
  if (!label || !/^https:\/\/[a-z]{2,3}\.wikipedia\.org\/wiki\/\S+$/.test(source.url)) return undefined;
  return { label, url: source.url };
}

function cleanLines(lines: string[] | undefined, count: number) {
  const clean = (lines ?? []).map((line) => line.trim());
  if (clean.length !== count || clean.some((line) => !line)) {
    throw new ConvexError(`Zagadka musi mieć dokładnie ${count} linijek tekstu.`);
  }
  if (clean.some((line) => line.length > LINE_LIMIT)) {
    throw new ConvexError(`Linijka może mieć najwyżej ${LINE_LIMIT} znaków.`);
  }
  return clean;
}

async function removeFiles(ctx: MutationCtx, files: (Id<"_storage"> | undefined)[]) {
  for (const file of files) {
    if (file) await ctx.storage.delete(file);
  }
}

export const savePuzzle = mutation({
  args: {
    secret: v.string(),
    id: v.optional(v.id("puzzles")),
    mode: modeValidator,
    date: v.string(),
    titleId: v.id("titles"),
    frames: v.array(v.id("_storage")),
    lines: v.optional(v.array(v.string())),
    clues: v.optional(v.record(v.string(), v.string())),
    poster: v.optional(v.id("_storage")),
    source: v.optional(sourceValidator),
  },
  handler: async (ctx, { secret, id, ...input }) => {
    assertSecret(secret);
    const data = {
      ...input,
      lines: MODES[input.mode].view === "lines" ? cleanLines(input.lines, lineCount(input.mode)) : undefined,
      clues: cleanClues(input.mode, input.clues),
      source: MODES[input.mode].view === "lines" ? cleanSource(input.source) : undefined,
    };
    if (!isIsoDate(data.date)) throw new ConvexError("Podaj poprawną datę.");
    if (MODES[data.mode].view === "lines") {
      if (data.frames.length > 0) throw new ConvexError("Ta zagadka nie ma kadrów, tylko linijki tekstu.");
    } else {
      if (data.frames.length !== FRAME_COUNT) throw new ConvexError("Zagadka musi mieć dokładnie 6 kadrów.");
      if (new Set(data.frames).size !== FRAME_COUNT) throw new ConvexError("Każdy kadr musi być innym plikiem.");
    }
    const title = await ctx.db.get(data.titleId);
    if (!title || title.mode !== titleMode(data.mode)) throw new ConvexError("Wybierz tytuł z tego samego trybu.");
    const taken = await ctx.db
      .query("puzzles")
      .withIndex("by_mode_date", (q) => q.eq("mode", data.mode).eq("date", data.date))
      .unique();
    if (taken && taken._id !== id) {
      throw new ConvexError(`Na ${data.date} jest już zagadka w tym trybie.`);
    }
    if (!id) return await ctx.db.insert("puzzles", { ...data, sample: false });
    const existing = await ctx.db.get(id);
    if (!existing) throw new ConvexError("Ta zagadka już nie istnieje.");
    const kept = new Set<Id<"_storage">>([...data.frames, ...(data.poster ? [data.poster] : [])]);
    await removeFiles(
      ctx,
      [...existing.frames, existing.poster].filter((file) => file && !kept.has(file)),
    );
    await ctx.db.replace(id, { ...data, sample: false });
    return id;
  },
});

export const deletePuzzle = mutation({
  args: { secret: v.string(), id: v.id("puzzles") },
  handler: async (ctx, { secret, id }) => {
    assertSecret(secret);
    const puzzle = await ctx.db.get(id);
    if (!puzzle) return;
    await removeFiles(ctx, [...puzzle.frames, puzzle.poster]);
    await ctx.db.delete(id);
  },
});

export const discardUploads = mutation({
  args: { secret: v.string(), files: v.array(v.id("_storage")) },
  handler: async (ctx, { secret, files }) => {
    assertSecret(secret);
    const puzzles = await ctx.db.query("puzzles").collect();
    const used = new Set(puzzles.flatMap((puzzle) => [...puzzle.frames, ...(puzzle.poster ? [puzzle.poster] : [])]));
    await removeFiles(
      ctx,
      files.filter((file) => !used.has(file)),
    );
  },
});

async function puzzlesUsingTitles(ctx: QueryCtx, mode: TitleMode) {
  const modes = ALL_MODES.filter((other) => titleMode(other) === mode);
  const lists = await Promise.all(
    modes.map((other) =>
      ctx.db
        .query("puzzles")
        .withIndex("by_mode_date", (q) => q.eq("mode", other))
        .collect(),
    ),
  );
  return lists.flat();
}

export const listTitles = query({
  args: { secret: v.string(), mode: titleModeValidator },
  handler: async (ctx, { secret, mode }) => {
    assertSecret(secret);
    const [titles, puzzles] = await Promise.all([
      ctx.db
        .query("titles")
        .withIndex("by_mode", (q) => q.eq("mode", mode))
        .collect(),
      puzzlesUsingTitles(ctx, mode),
    ]);
    const usage = new Map<string, number>();
    for (const puzzle of puzzles) usage.set(puzzle.titleId, (usage.get(puzzle.titleId) ?? 0) + 1);
    return titles
      .map((title) => ({
        id: title._id,
        title: title.title,
        originalTitle: title.originalTitle,
        englishTitle: title.englishTitle,
        year: title.year,
        platform: title.platform,
        artist: title.artist,
        puzzles: usage.get(title._id) ?? 0,
      }))
      .sort((a, b) => a.title.localeCompare(b.title, "pl"));
  },
});

const titleFields = {
  title: v.string(),
  originalTitle: v.optional(v.string()),
  englishTitle: v.optional(v.string()),
  englishPoster: v.optional(v.string()),
  year: v.number(),
  platform: v.optional(v.string()),
  artist: v.optional(v.string()),
};

function cleanTitle(fields: {
  title: string;
  originalTitle?: string;
  englishTitle?: string;
  englishPoster?: string;
  year: number;
  platform?: string;
  artist?: string;
}) {
  const title = fields.title.trim();
  if (!title) throw new ConvexError("Podaj tytuł.");
  if (!Number.isInteger(fields.year) || fields.year < 1880 || fields.year > 2100) {
    throw new ConvexError("Podaj rok między 1880 a 2100.");
  }
  const originalTitle = fields.originalTitle?.trim();
  const englishTitle = fields.englishTitle?.trim();
  const englishPoster = fields.englishPoster?.trim();
  const platform = fields.platform?.trim();
  const artist = fields.artist?.trim();
  return {
    title,
    year: fields.year,
    originalTitle: originalTitle && originalTitle !== title ? originalTitle : undefined,
    englishTitle: englishTitle || undefined,
    englishPoster:
      englishPoster && /^\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(englishPoster) ? englishPoster : undefined,
    platform: platform || undefined,
    artist: artist || undefined,
  };
}

export const saveTitle = mutation({
  args: { secret: v.string(), id: v.optional(v.id("titles")), mode: titleModeValidator, ...titleFields },
  handler: async (ctx, { secret, id, mode, ...fields }) => {
    assertSecret(secret);
    const clean = cleanTitle(fields);
    const duplicate = (
      await ctx.db
        .query("titles")
        .withIndex("by_mode", (q) => q.eq("mode", mode))
        .collect()
    ).find((row) => row._id !== id && row.title === clean.title && row.year === clean.year);
    if (duplicate) throw new ConvexError(`„${clean.title}” (${clean.year}) jest już w bazie.`);
    if (!id) return await ctx.db.insert("titles", { mode, ...clean });
    const existing = await ctx.db.get(id);
    if (!existing) throw new ConvexError("Ten tytuł już nie istnieje.");
    await ctx.db.replace(id, {
      mode: existing.mode,
      ...clean,
      englishPoster: clean.englishPoster ?? existing.englishPoster,
    });
    return id;
  },
});

export const importTitles = mutation({
  args: { secret: v.string(), mode: titleModeValidator, titles: v.array(v.object(titleFields)) },
  handler: async (ctx, { secret, mode, titles }) => {
    assertSecret(secret);
    if (titles.length > 500) throw new ConvexError("Jednorazowo można dodać najwyżej 500 tytułów.");
    const existing = await ctx.db
      .query("titles")
      .withIndex("by_mode", (q) => q.eq("mode", mode))
      .collect();
    const names = (row: { title: string; originalTitle?: string; englishTitle?: string; artist?: string }) =>
      [row.title, row.originalTitle, row.englishTitle]
        .filter(Boolean)
        .map((name) => `${name!.normalize("NFC").trim().toLowerCase()}|${row.artist?.trim().toLowerCase() ?? ""}`);
    const seen = new Set(existing.flatMap((row) => names(row).map((name) => `${name}|${row.year}`)));
    let added = 0;
    let updated = 0;
    for (const fields of titles) {
      const clean = cleanTitle(fields);
      const own = names(clean);
      const near = [clean.year - 1, clean.year, clean.year + 1];
      const match = existing.find((row) =>
        own.some((name) => near.some((year) => row.year === year && names(row).includes(name))),
      );
      if (match) {
        const englishTitle = clean.englishTitle || match.englishTitle;
        const englishPoster = clean.englishPoster || match.englishPoster;
        if (englishTitle !== match.englishTitle || englishPoster !== match.englishPoster) {
          await ctx.db.patch(match._id, { englishTitle, englishPoster });
          match.englishTitle = englishTitle;
          match.englishPoster = englishPoster;
          updated++;
        }
        continue;
      }
      if (own.some((name) => near.some((year) => seen.has(`${name}|${year}`)))) continue;
      own.forEach((name) => seen.add(`${name}|${clean.year}`));
      await ctx.db.insert("titles", { mode, ...clean });
      added++;
    }
    return { added, updated, skipped: titles.length - added - updated };
  },
});

export const deleteTitle = mutation({
  args: { secret: v.string(), id: v.id("titles") },
  handler: async (ctx, { secret, id }) => {
    assertSecret(secret);
    const title = await ctx.db.get(id);
    if (!title) return;
    const used = (await puzzlesUsingTitles(ctx, title.mode)).find((puzzle) => puzzle.titleId === id);
    if (used) throw new ConvexError("Tego tytułu używa zagadka. Najpierw zmień albo usuń zagadkę.");
    await ctx.db.delete(id);
  },
});
