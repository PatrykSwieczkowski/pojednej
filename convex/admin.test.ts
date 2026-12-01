import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addDays, puzzleNumber, warsawDate } from "../lib/date";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules: Record<string, () => Promise<unknown>> = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./_generated/server.js": () => import("./_generated/server.js"),
  "./schema.ts": () => import("./schema"),
  "./game.ts": () => import("./game"),
  "./seed.ts": () => import("./seed"),
  "./admin.ts": () => import("./admin"),
};

const secret = "admin-test-secret-long-enough";
const today = () => warsawDate(new Date());

beforeEach(() => {
  process.env.ADMIN_SECRET = secret;
});

afterEach(() => {
  delete process.env.ADMIN_SECRET;
});

async function setup() {
  const t = convexTest(schema, modules);
  await t.action(internal.seed.run, {});
  const titles = await t.query(api.admin.listTitles, { secret, mode: "movies" });
  const files = await t.run(async (ctx) =>
    Promise.all(
      Array.from({ length: 8 }, (_, i) => ctx.storage.store(new Blob([`kadr ${i}`], { type: "image/webp" }))),
    ),
  );
  const byTitle = (name: string) => titles.find((title) => title.title === name)!.id;
  return { t, files, byTitle };
}

describe("access", () => {
  it("rejects a wrong, short or missing secret", async () => {
    const t = convexTest(schema, modules);
    await expect(t.query(api.admin.overview, { secret: "nope" })).rejects.toThrow("Brak dostępu");
    process.env.ADMIN_SECRET = "short";
    await expect(t.query(api.admin.overview, { secret: "short" })).rejects.toThrow("Brak dostępu");
    delete process.env.ADMIN_SECRET;
    await expect(t.mutation(api.admin.generateUploadUrl, { secret })).rejects.toThrow("Brak dostępu");
  });
});

describe("puzzles", () => {
  it("summarises the schedule", async () => {
    const { t } = await setup();
    const overview = await t.query(api.admin.overview, { secret });
    expect(overview.today).toBe(today());
    expect(overview.movies).toMatchObject({ total: 3, scheduled: 0, hasToday: true, lastScheduled: today() });
    expect(overview.movies.dates).toEqual([today()]);
    expect(overview.games.titles).toBeGreaterThan(300);
  });

  it("creates, edits and deletes a puzzle and cleans up its files", async () => {
    const { t, files, byTitle } = await setup();
    const date = addDays(today(), 2);
    const id = await t.mutation(api.admin.savePuzzle, {
      secret,
      mode: "movies",
      date,
      titleId: byTitle("Seksmisja"),
      frames: files.slice(0, 6),
      clues: { studio: " Zespół Filmowy Kadr ", genre: "komedia" },
      poster: files[6],
    });
    const list = await t.query(api.admin.listPuzzles, { secret, mode: "movies" });
    expect(list[0]).toMatchObject({
      id,
      date,
      number: puzzleNumber(date),
      title: "Seksmisja",
      published: false,
      sample: false,
    });

    const saved = await t.query(api.admin.getPuzzle, { secret, id });
    expect(saved?.frames).toHaveLength(6);
    expect(saved?.poster?.id).toBe(files[6]);
    expect(saved?.clues).toEqual({ studio: "Zespół Filmowy Kadr" });

    await t.mutation(api.admin.savePuzzle, {
      secret,
      id,
      mode: "movies",
      date,
      titleId: byTitle("Seksmisja"),
      frames: [files[7], ...files.slice(1, 6)],
    });
    const stillThere = await t.run((ctx) =>
      Promise.all([files[0], files[6], files[7]].map((f) => ctx.storage.getUrl(f))),
    );
    expect(stillThere[0]).toBeNull();
    expect(stillThere[1]).toBeNull();
    expect(stillThere[2]).not.toBeNull();

    await t.mutation(api.admin.deletePuzzle, { secret, id });
    expect(await t.query(api.admin.getPuzzle, { secret, id })).toBeNull();
    expect(await t.run((ctx) => ctx.storage.getUrl(files[7]))).toBeNull();
    await t.mutation(api.admin.deletePuzzle, { secret, id });
  });

  it("validates dates, frames, titles and free days", async () => {
    const { t, files, byTitle } = await setup();
    const base = { secret, mode: "movies" as const, titleId: byTitle("Seksmisja"), frames: files.slice(0, 6) };
    await expect(t.mutation(api.admin.savePuzzle, { ...base, date: "jutro" })).rejects.toThrow("poprawną datę");
    await expect(
      t.mutation(api.admin.savePuzzle, { ...base, date: addDays(today(), 5), frames: files.slice(0, 5) }),
    ).rejects.toThrow("dokładnie 6");
    await expect(
      t.mutation(api.admin.savePuzzle, {
        ...base,
        date: addDays(today(), 5),
        frames: [files[0], files[0], ...files.slice(2, 6)],
      }),
    ).rejects.toThrow("innym plikiem");
    await expect(t.mutation(api.admin.savePuzzle, { ...base, date: today() })).rejects.toThrow("jest już zagadka");
    const games = await t.query(api.admin.listTitles, { secret, mode: "games" });
    await expect(
      t.mutation(api.admin.savePuzzle, { ...base, date: addDays(today(), 5), titleId: games[0].id }),
    ).rejects.toThrow("tego samego trybu");
    const ghost = await t.run(async (ctx) => {
      const id = await ctx.db.insert("puzzles", {
        mode: "movies",
        titleId: base.titleId,
        date: "2026-01-01",
        frames: [],
      });
      await ctx.db.delete(id);
      return id;
    });
    await expect(t.mutation(api.admin.savePuzzle, { ...base, id: ghost, date: addDays(today(), 6) })).rejects.toThrow(
      "już nie istnieje",
    );
  });

  it("removes only unused uploads", async () => {
    const { t, files, byTitle } = await setup();
    await t.mutation(api.admin.savePuzzle, {
      secret,
      mode: "movies",
      date: addDays(today(), 1),
      titleId: byTitle("Miś"),
      frames: files.slice(0, 6),
    });
    await t.mutation(api.admin.discardUploads, { secret, files: [files[0], files[7]] });
    const urls = await t.run((ctx) => Promise.all([files[0], files[7]].map((f) => ctx.storage.getUrl(f))));
    expect(urls[0]).not.toBeNull();
    expect(urls[1]).toBeNull();
    expect(typeof (await t.mutation(api.admin.generateUploadUrl, { secret }))).toBe("string");
  });
});

describe("titles", () => {
  it("adds, edits and protects titles in use", async () => {
    const { t, byTitle } = await setup();
    const id = await t.mutation(api.admin.saveTitle, {
      secret,
      mode: "games",
      title: "  Nowa gra ",
      originalTitle: "Nowa gra",
      year: 2026,
      platform: " ",
    });
    let games = await t.query(api.admin.listTitles, { secret, mode: "games" });
    const created = games.find((game) => game.id === id)!;
    expect(created).toMatchObject({ title: "Nowa gra", puzzles: 0 });
    expect(created.originalTitle).toBeUndefined();
    expect(created.platform).toBeUndefined();
    await t.mutation(api.admin.saveTitle, { secret, id, mode: "games", title: "Nowa gra", year: 2025, platform: "PC" });
    games = await t.query(api.admin.listTitles, { secret, mode: "games" });
    expect(games.find((game) => game.id === id)).toMatchObject({ year: 2025, platform: "PC" });

    await expect(
      t.mutation(api.admin.saveTitle, { secret, mode: "games", title: "Nowa gra", year: 2025 }),
    ).rejects.toThrow("jest już w bazie");
    await expect(t.mutation(api.admin.saveTitle, { secret, mode: "games", title: " ", year: 2025 })).rejects.toThrow(
      "Podaj tytuł",
    );
    await expect(t.mutation(api.admin.saveTitle, { secret, mode: "games", title: "X", year: 1700 })).rejects.toThrow(
      "Podaj rok",
    );

    await t.mutation(api.admin.deleteTitle, { secret, id });
    await t.mutation(api.admin.deleteTitle, { secret, id });
    await expect(
      t.mutation(api.admin.saveTitle, { secret, id, mode: "games", title: "Y", year: 2020 }),
    ).rejects.toThrow("już nie istnieje");
    const matrix = byTitle("Matrix") as Id<"titles">;
    await expect(t.mutation(api.admin.deleteTitle, { secret, id: matrix })).rejects.toThrow("używa zagadka");
    const movies = await t.query(api.admin.listTitles, { secret, mode: "movies" });
    expect(movies.find((movie) => movie.id === matrix)?.puzzles).toBe(3);
  });
});

describe("music", () => {
  it("saves songs with artists and puzzles made of six lyric lines", async () => {
    const { t, files } = await setup();
    const overview = await t.query(api.admin.overview, { secret });
    expect(overview.music).toMatchObject({ total: 3, hasToday: true });
    const songs = await t.query(api.admin.listTitles, { secret, mode: "music" });
    expect(songs.find((song) => song.title === "Bohemian Rhapsody")?.artist).toBe("Queen");
    const songId = await t.mutation(api.admin.saveTitle, {
      secret,
      mode: "music",
      title: " Nowa piosenka ",
      year: 2024,
      artist: " Zespół ",
    });
    const saved = (await t.query(api.admin.listTitles, { secret, mode: "music" })).find((song) => song.id === songId);
    expect(saved).toMatchObject({ title: "Nowa piosenka", artist: "Zespół" });

    const lines = ["raz", "dwa", "trzy", "cztery", "pięć", "sześć"];
    const date = addDays(today(), 3);
    const base = { secret, mode: "music" as const, date, titleId: songId, frames: [] };
    await expect(t.mutation(api.admin.savePuzzle, { ...base, lines: lines.slice(0, 5) })).rejects.toThrow(
      "dokładnie 6 linijek",
    );
    await expect(t.mutation(api.admin.savePuzzle, { ...base, lines: [...lines.slice(0, 5), "  "] })).rejects.toThrow(
      "dokładnie 6 linijek",
    );
    await expect(
      t.mutation(api.admin.savePuzzle, { ...base, lines: [...lines.slice(0, 5), "x".repeat(161)] }),
    ).rejects.toThrow("najwyżej 160 znaków");
    await expect(t.mutation(api.admin.savePuzzle, { ...base, frames: files.slice(0, 6), lines })).rejects.toThrow(
      "nie ma kadrów",
    );
    const id = await t.mutation(api.admin.savePuzzle, { ...base, lines: lines.map((line) => ` ${line} `) });
    const puzzle = await t.query(api.admin.getPuzzle, { secret, id });
    expect(puzzle?.lines).toEqual(lines);
    expect(puzzle?.frameCount).toBe(6);
    const movie = await t.query(api.admin.listPuzzles, { secret, mode: "movies" });
    expect((await t.query(api.admin.getPuzzle, { secret, id: movie[0].id }))?.lines).toEqual([]);
  });

  it("asks for eight actors in a cast puzzle", async () => {
    const { t, byTitle } = await setup();
    const actors = Array.from({ length: 8 }, (_, index) => `Aktor ${index + 1}`);
    const base = {
      secret,
      mode: "cast" as const,
      date: addDays(today(), 4),
      titleId: byTitle("Seksmisja") as Id<"titles">,
      frames: [],
    };
    await expect(t.mutation(api.admin.savePuzzle, { ...base, lines: actors.slice(0, 6) })).rejects.toThrow(
      "dokładnie 8 linijek",
    );
    const id = await t.mutation(api.admin.savePuzzle, { ...base, lines: actors });
    expect((await t.query(api.admin.getPuzzle, { secret, id }))?.lines).toEqual(actors);
  });

  it("asks for seven plot clues and keeps only a Wikipedia source", async () => {
    const { t, byTitle } = await setup();
    const clues = Array.from({ length: 7 }, (_, index) => `Wskazówka ${index + 1}`);
    const base = {
      secret,
      mode: "plot" as const,
      date: addDays(today(), 5),
      titleId: byTitle("Seksmisja") as Id<"titles">,
      frames: [],
    };
    await expect(t.mutation(api.admin.savePuzzle, { ...base, lines: clues.slice(0, 6) })).rejects.toThrow(
      "dokładnie 7 linijek",
    );
    const source = { label: " Wikipedia: Seksmisja ", url: "https://pl.wikipedia.org/wiki/Seksmisja" };
    const id = await t.mutation(api.admin.savePuzzle, { ...base, lines: clues, source });
    expect(await t.query(api.admin.getPuzzle, { secret, id })).toMatchObject({
      lines: clues,
      source: { label: "Wikipedia: Seksmisja", url: source.url },
    });
    for (const bad of [
      { label: "Strona", url: "https://example.com/wiki/Seksmisja" },
      { label: " ", url: source.url },
    ]) {
      await t.mutation(api.admin.savePuzzle, { ...base, id, lines: clues, source: bad });
      expect((await t.query(api.admin.getPuzzle, { secret, id }))?.source).toBeNull();
    }
    const movie = await t.query(api.admin.listPuzzles, { secret, mode: "movies" });
    expect((await t.query(api.admin.getPuzzle, { secret, id: movie[0].id }))?.source).toBeNull();
  });
});

describe("title import", () => {
  it("adds new titles in bulk and skips ones already in the base", async () => {
    const { t } = await setup();
    const result = await t.mutation(api.admin.importTitles, {
      secret,
      mode: "music",
      titles: [
        { title: "Bohemian Rhapsody", year: 1975, artist: "Queen" },
        { title: "Nowa", year: 2024, artist: "Ktoś" },
        { title: "Nowa", year: 2024, artist: "Ktoś" },
      ],
    });
    expect(result).toEqual({ added: 1, skipped: 2 });
    const songs = await t.query(api.admin.listTitles, { secret, mode: "music" });
    expect(songs.filter((song) => song.title === "Nowa")).toHaveLength(1);
    await expect(
      t.mutation(api.admin.importTitles, {
        secret,
        mode: "music",
        titles: Array.from({ length: 501 }, (_, i) => ({ title: `S${i}`, year: 2000 })),
      }),
    ).rejects.toThrow("najwyżej 500");
  });
});

describe("title import from external lists", () => {
  it("skips a movie that already exists under its original title", async () => {
    const { t } = await setup();
    await t.mutation(api.admin.importTitles, { secret, mode: "movies", titles: [{ title: "Inception", year: 2010 }] });
    const result = await t.mutation(api.admin.importTitles, {
      secret,
      mode: "movies",
      titles: [
        { title: "Incepcja", originalTitle: "Inception", year: 2010 },
        { title: "INCEPTION", year: 2010 },
        { title: "Inception", year: 2011 },
        { title: "Inception", year: 2013 },
        { title: "Folie à deux", year: 2024 },
        { title: "Folie à deux", year: 2024 },
      ],
    });
    expect(result).toEqual({ added: 2, skipped: 4 });
    const songs = await t.mutation(api.admin.importTitles, {
      secret,
      mode: "music",
      titles: [
        { title: "Echo Testowe", year: 2015, artist: "Pierwszy" },
        { title: "Echo Testowe", year: 2015, artist: "Drugi" },
      ],
    });
    expect(songs).toEqual({ added: 2, skipped: 0 });
  });
});

describe("players per puzzle", () => {
  it("shows how many players finished a puzzle and how many solved it", async () => {
    const { t } = await setup();
    const [todays] = await t.query(api.admin.listPuzzles, { secret, mode: "movies" });
    expect(todays).toMatchObject({ players: 0, solved: 0, solvedPercent: null });
    const titles = await t.query(api.game.titles, { mode: "movies" });
    const answer = titles.find((title) => title.title === "Matrix")!.id;
    const args = { mode: "movies" as const, date: today() };
    await t.mutation(api.game.recordPlay, { ...args, player: "player-1111", attempts: [answer] });
    await t.mutation(api.game.recordPlay, { ...args, player: "player-2222", attempts: Array(6).fill(null) });
    await t.mutation(internal.game.countPlays, {});
    const [after] = await t.query(api.admin.listPuzzles, { secret, mode: "movies" });
    expect(after).toMatchObject({ players: 2, solved: 1, solvedPercent: 50 });
  });
});
