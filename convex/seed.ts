import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { modeValidator, titleModeValidator } from "./schema";
import { addDays, warsawDate } from "../lib/date";
import { ALL_MODES, MODES, isTitleMode, titleMode } from "../lib/modes";
import { placeholderFrame, placeholderPoster } from "../lib/placeholder";
import movies from "../data/movies.json";
import games from "../data/games.json";
import music from "../data/music.json";

type Row = [string, string, number, string?];

const titleValidator = v.object({
  title: v.string(),
  originalTitle: v.optional(v.string()),
  year: v.number(),
  platform: v.optional(v.string()),
  artist: v.optional(v.string()),
});

function toTitles(rows: Row[], extra: "platform" | "artist") {
  return rows.map(([title, originalTitle, year, detail]) => ({
    title,
    originalTitle: originalTitle || undefined,
    year,
    [extra]: detail || undefined,
  }));
}

const SAMPLE_LINES = [
  "Pierwsza przykładowa linijka tekstu",
  "Druga linijka zastępuje prawdziwy tekst",
  "Trzecia linijka do testowania gry",
  "Czwarta linijka, wciąż bez nazwy",
  "Piąta linijka prawie zdradza tytuł",
  "Szósta i ostatnia linijka refrenu",
];

const SAMPLES = {
  movies: [
    { title: "Incepcja", year: 2010, clues: { studio: "Warner Bros.", director: "Christopher Nolan" } },
    { title: "Miś", year: 1981, clues: { studio: "Zespół Filmowy Perspektywa", director: "Stanisław Bareja" } },
    { title: "Matrix", year: 1999, clues: { studio: "Warner Bros.", director: "Lana i Lilly Wachowskie" } },
  ],
  games: [
    { title: "Minecraft", year: 2011, clues: { studio: "Mojang", genre: "sandbox" } },
    { title: "Hollow Knight", year: 2017, clues: { studio: "Team Cherry", genre: "metroidvania" } },
    { title: "Wiedźmin 3: Dziki Gon", year: 2015, clues: { studio: "CD Projekt Red", genre: "RPG akcji" } },
  ],
  music: [
    { title: "Bohemian Rhapsody", year: 1975, clues: { genre: "rock" } },
    { title: "Przeżyj to sam", year: 1985, clues: { genre: "rock" } },
    { title: "Wonderwall", year: 1995, clues: { genre: "britpop" } },
  ],
  cast: [
    {
      title: "Incepcja",
      year: 2010,
      clues: { studio: "Warner Bros.", director: "Christopher Nolan" },
      lines: [
        "Lukas Haas jako Nash",
        "Pete Postlethwaite jako Maurice Fischer",
        "Dileep Rao jako Yusuf",
        "Tom Berenger jako Browning",
        "Cillian Murphy jako Robert Fischer",
        "Tom Hardy jako Eames",
        "Joseph Gordon-Levitt jako Arthur",
        "Leonardo DiCaprio jako Cobb",
      ],
    },
    {
      title: "Matrix",
      year: 1999,
      clues: { studio: "Warner Bros.", director: "Lana i Lilly Wachowskie" },
      lines: [
        "Marcus Chong jako Tank",
        "Julian Arahanga jako Apoc",
        "Joe Pantoliano jako Cypher",
        "Gloria Foster jako Wyrocznia",
        "Hugo Weaving jako Agent Smith",
        "Carrie-Anne Moss jako Trinity",
        "Laurence Fishburne jako Morfeusz",
        "Keanu Reeves jako Neo",
      ],
    },
  ],
  plot: [
    {
      title: "Matrix",
      year: 1999,
      clues: { studio: "Warner Bros.", director: "Lana i Lilly Wachowskie" },
      lines: [
        "Gatunek: akcja, science fiction",
        "Lata 90., produkcja: Stany Zjednoczone",
        "Słowa kluczowe: haker, symulacja, sztuczna inteligencja",
        "Słowa kluczowe: wybraniec, ruch oporu, sztuki walki",
        "Hasło: Witaj w prawdziwym świecie",
        "Opis: Haker odkrywa, że świat, który zna, jest tylko symulacją stworzoną przez maszyny.",
      ],
    },
    {
      title: "Incepcja",
      year: 2010,
      clues: { studio: "Warner Bros.", director: "Christopher Nolan" },
      lines: [
        "Gatunek: akcja, science fiction, thriller",
        "Lata 2010., produkcja: Stany Zjednoczone, Wielka Brytania",
        "Słowa kluczowe: sen, podświadomość, skok",
        "Słowa kluczowe: wspólny sen, totem, labirynt",
        "Hasło: Twój umysł jest miejscem zbrodni",
        "Opis: Złodziej kradnący sekrety ze snów dostaje zlecenie, by tym razem zasiać w czyimś umyśle nową myśl.",
      ],
    },
  ],
} as const;

export const countTitles = internalQuery({
  args: { mode: titleModeValidator },
  handler: async (ctx, { mode }) => {
    const first = await ctx.db
      .query("titles")
      .withIndex("by_mode", (q) => q.eq("mode", mode))
      .first();
    return first ? 1 : 0;
  },
});

export const insertTitles = internalMutation({
  args: { mode: titleModeValidator, titles: v.array(titleValidator) },
  handler: async (ctx, { mode, titles }) => {
    for (const title of titles) {
      await ctx.db.insert("titles", { mode, ...title });
    }
  },
});

export const findSampleTarget = internalQuery({
  args: { mode: modeValidator, date: v.string(), title: v.string(), year: v.number() },
  handler: async (ctx, { mode, date, title, year }) => {
    const existing = await ctx.db
      .query("puzzles")
      .withIndex("by_mode_date", (q) => q.eq("mode", mode).eq("date", date))
      .unique();
    if (existing) return null;
    const rows = await ctx.db
      .query("titles")
      .withIndex("by_mode", (q) => q.eq("mode", titleMode(mode)))
      .collect();
    const match = rows.find((row) => row.title === title && row.year === year);
    return match ? match._id : null;
  },
});

export const insertPuzzle = internalMutation({
  args: {
    mode: modeValidator,
    date: v.string(),
    titleId: v.id("titles"),
    frames: v.array(v.id("_storage")),
    lines: v.optional(v.array(v.string())),
    clues: v.optional(v.record(v.string(), v.string())),
    poster: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("puzzles", { ...args, sample: true });
  },
});

export const run = internalAction({
  args: {},
  handler: async (ctx) => {
    const sources = { movies: movies.items as Row[], games: games.items as Row[], music: music.items as Row[] };
    const today = warsawDate(new Date());
    const report: string[] = [];

    for (const mode of ALL_MODES) {
      if (isTitleMode(mode) && (await ctx.runQuery(internal.seed.countTitles, { mode })) === 0) {
        const titles = toTitles(sources[mode], mode === "music" ? "artist" : "platform");
        for (let i = 0; i < titles.length; i += 200) {
          await ctx.runMutation(internal.seed.insertTitles, { mode, titles: titles.slice(i, i + 200) });
        }
        report.push(`${mode}: dodano ${titles.length} tytułów`);
      }

      for (const [offset, sample] of SAMPLES[mode].entries()) {
        const date = addDays(today, offset - (SAMPLES[mode].length - 1));
        const titleId = await ctx.runQuery(internal.seed.findSampleTarget, {
          mode,
          date,
          title: sample.title,
          year: sample.year,
        });
        if (!titleId) continue;
        const seed = `${mode}-${date}`;
        const frames: Id<"_storage">[] = [];
        const lineMode = MODES[mode].view === "lines";
        for (let index = 1; index <= (lineMode ? 0 : 6); index++) {
          const svg = placeholderFrame(mode, seed, index);
          frames.push(await ctx.storage.store(new Blob([svg], { type: "image/svg+xml" })));
        }
        const poster = await ctx.storage.store(
          new Blob([placeholderPoster(mode, seed, sample.title, sample.year)], { type: "image/svg+xml" }),
        );
        const lines = lineMode ? [...((sample as { lines?: readonly string[] }).lines ?? SAMPLE_LINES)] : undefined;
        await ctx.runMutation(internal.seed.insertPuzzle, {
          mode,
          date,
          titleId,
          frames,
          lines,
          clues: sample.clues,
          poster,
        });
        report.push(`${mode}: przykładowa zagadka na ${date}`);
      }
    }
    return report.length ? report : ["Nic do dodania, dane już są."];
  },
});
