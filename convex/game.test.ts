import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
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
};

const today = () => warsawDate(new Date());

async function setup() {
  const t = convexTest(schema, modules);
  await t.action(internal.seed.run, {});
  const titles = await t.query(api.game.titles, { mode: "movies" });
  const matrix = titles.find((title) => title.title === "Matrix")!;
  const mis = titles.find((title) => title.title === "Miś")!;
  return { t, matrix, mis };
}

describe("seed", () => {
  it("adds titles and three sample puzzles per mode only once", async () => {
    const t = convexTest(schema, modules);
    const first = await t.action(internal.seed.run, {});
    expect(first).toContain(`movies: przykładowa zagadka na ${today()}`);
    expect(first).toContain(`games: przykładowa zagadka na ${addDays(today(), -2)}`);
    expect(await t.action(internal.seed.run, {})).toEqual(["Nic do dodania, dane już są."]);
    const games = await t.query(api.game.titles, { mode: "games" });
    expect(games.length).toBeGreaterThan(300);
    expect(games.find((game) => game.title === "Minecraft")?.platform).toContain("PC");
  });
});

describe("puzzle", () => {
  it("returns only the requested number of frames without the answer", async () => {
    const { t } = await setup();
    const puzzle = await t.query(api.game.puzzle, { mode: "movies", date: today(), revealed: 2 });
    expect(puzzle?.number).toBe(puzzleNumber(today()));
    expect(puzzle?.sample).toBe(true);
    expect(puzzle?.frames).toHaveLength(2);
    expect(puzzle?.frames[0].svg).toBe(true);
    expect(JSON.stringify(puzzle)).not.toContain("Matrix");
  });

  it("clamps the frame count", async () => {
    const { t } = await setup();
    expect((await t.query(api.game.puzzle, { mode: "movies", date: today(), revealed: 0 }))?.frames).toHaveLength(1);
    expect((await t.query(api.game.puzzle, { mode: "movies", date: today(), revealed: 40 }))?.frames).toHaveLength(6);
  });

  it("hides future, invalid and missing dates", async () => {
    const { t, matrix } = await setup();
    const tomorrow = addDays(today(), 1);
    await t.run(async (ctx) => {
      await ctx.db.insert("puzzles", {
        mode: "movies",
        date: tomorrow,
        titleId: matrix.id as Id<"titles">,
        frames: [],
      });
    });
    expect(await t.query(api.game.puzzle, { mode: "movies", date: tomorrow, revealed: 1 })).toBeNull();
    expect(await t.query(api.game.puzzle, { mode: "movies", date: "jutro", revealed: 1 })).toBeNull();
    expect(await t.query(api.game.puzzle, { mode: "movies", date: "2026-10-01", revealed: 1 })).toBeNull();
  });
});

describe("guesses and results", () => {
  it("checks guesses on the server", async () => {
    const { t, matrix, mis } = await setup();
    const args = { mode: "movies" as const, date: today() };
    expect(await t.query(api.game.checkGuess, { ...args, titleId: matrix.id })).toEqual({ correct: true });
    expect(await t.query(api.game.checkGuess, { ...args, titleId: mis.id })).toEqual({ correct: false });
    expect(await t.query(api.game.checkGuess, { ...args, date: "2026-10-01", titleId: matrix.id })).toEqual({
      correct: false,
    });
  });

  it("reveals the answer only after a win or six attempts", async () => {
    const { t, matrix, mis } = await setup();
    const args = { mode: "movies" as const, date: today() };
    expect(await t.query(api.game.result, { ...args, attempts: [mis.id, null] })).toBeNull();
    const won = await t.query(api.game.result, { ...args, attempts: [mis.id, matrix.id] });
    expect(won?.title).toBe("Matrix");
    expect(won?.year).toBe(1999);
    expect(won?.frames).toHaveLength(6);
    expect(won?.poster?.svg).toBe(true);
    const lost = await t.query(api.game.result, { ...args, attempts: [null, null, null, null, null, mis.id] });
    expect(lost?.title).toBe("Matrix");
    expect(lost?.source).toBeNull();
    expect(await t.query(api.game.result, { ...args, date: "2026-10-01", attempts: [matrix.id] })).toBeNull();
  });
});

describe("archive", () => {
  it("lists published puzzles newest first and skips future ones", async () => {
    const { t, matrix } = await setup();
    await t.run(async (ctx) => {
      await ctx.db.insert("puzzles", {
        mode: "games",
        date: addDays(today(), 3),
        titleId: matrix.id as Id<"titles">,
        frames: [],
      });
    });
    expect(await t.query(api.game.archive, { mode: "games" })).toEqual(
      [0, -1, -2].map((offset) => {
        const date = addDays(today(), offset);
        return { date, number: puzzleNumber(date) };
      }),
    );
  });
});

describe("results of other players", () => {
  it("counts each player once with an outcome checked on the server", async () => {
    const { t, matrix, mis } = await setup();
    const args = { mode: "movies" as const, date: today() };
    const empty = await t.query(api.game.distribution, args);
    expect(empty).toEqual({ counts: [0, 0, 0, 0, 0, 0, 0], total: 0, mistake: null });
    const record = (player: string, attempts: (string | null)[]) =>
      t.mutation(api.game.recordPlay, { ...args, player, attempts });
    expect(await record("player-aaaa", [mis.id, matrix.id])).toBe(true);
    expect(await record("player-aaaa", [matrix.id])).toBe(false);
    expect(await record("player-bbbb", [matrix.id])).toBe(true);
    expect(await record("player-cccc", [null, null, null, null, null, mis.id])).toBe(true);
    expect(await record("player-dddd", [mis.id])).toBe(false);
    expect(await record("short", [matrix.id])).toBe(false);
    expect(
      await record(
        "player-eeee",
        Array.from({ length: 7 }, () => null),
      ),
    ).toBe(false);
    expect(
      await t.mutation(api.game.recordPlay, {
        ...args,
        date: "2026-10-01",
        player: "player-ffff",
        attempts: [matrix.id],
      }),
    ).toBe(false);
    expect(await t.query(api.game.distribution, args)).toEqual({
      counts: [0, 0, 0, 0, 0, 0, 0],
      total: 0,
      mistake: null,
    });
    expect(await t.query(api.game.distribution, { ...args, player: "player-aaaa" })).toEqual({
      counts: [0, 1, 0, 0, 0, 0, 0],
      total: 1,
      mistake: null,
    });
    expect(await t.mutation(internal.game.countPlays, {})).toBe(3);
    expect(await t.mutation(internal.game.countPlays, {})).toBe(0);
    const counted = { counts: [1, 1, 0, 0, 0, 0, 1], total: 3, mistake: { title: "Miś", percent: 67 } };
    expect(await t.query(api.game.distribution, args)).toEqual(counted);
    expect(await t.query(api.game.distribution, { ...args, player: "player-aaaa" })).toEqual(counted);
    expect(await t.query(api.game.distribution, { ...args, player: "bad id" })).toEqual(counted);
    await record("player-gggg", [matrix.id]);
    expect(await t.mutation(internal.game.countPlays, {})).toBe(1);
    expect((await t.query(api.game.distribution, args))?.counts[0]).toBe(2);
    expect(await t.query(api.game.distribution, { ...args, date: "2026-10-01" })).toBeNull();
  });
});

describe("cast and plot", () => {
  it("guesses movie titles, rolls the cast line by line and lists today's modes", async () => {
    const { t, matrix, mis } = await setup();
    const day = today();
    const first = await t.query(api.game.puzzle, { mode: "cast", date: day, revealed: 2 });
    expect(first?.frames).toEqual([]);
    expect(first?.lineTotal).toBe(8);
    expect(first?.lines).toEqual([
      "Marcus Chong jako Tank",
      "Julian Arahanga jako Apoc",
      "Joe Pantoliano jako Cypher",
      "Gloria Foster jako Wyrocznia",
    ]);
    expect((await t.query(api.game.checkGuess, { mode: "cast", date: day, titleId: matrix.id })).correct).toBe(true);
    expect((await t.query(api.game.checkGuess, { mode: "plot", date: day, titleId: mis.id })).correct).toBe(false);
    const plot = await t.query(api.game.puzzle, { mode: "plot", date: day, revealed: 1 });
    expect(plot?.lineTotal).toBe(7);
    expect(plot?.lines).toHaveLength(2);
    expect(plot?.lines[0]).toMatch(/^Gatunek: akcja, science fiction, thriller. Lata 2010./);
    expect(await t.query(api.game.available, { date: day })).toEqual(["movies", "cast", "plot", "games", "music"]);
    expect(await t.query(api.game.available, { date: addDays(day, -2) })).toEqual(["movies", "games", "music"]);
  });
});

describe("music", () => {
  it("reveals lyric lines one by one and the song with its artist at the end", async () => {
    const t = convexTest(schema, modules);
    await t.action(internal.seed.run, {});
    const args = { mode: "music" as const, date: today() };
    const songs = await t.query(api.game.titles, { mode: "music" });
    const answer = songs.find((song) => song.title === "Wonderwall")!;
    expect(answer.artist).toBe("Oasis");
    const puzzle = await t.query(api.game.puzzle, { ...args, revealed: 2 });
    expect(puzzle?.frames).toEqual([]);
    expect(puzzle?.lines).toHaveLength(2);
    const result = await t.query(api.game.result, { ...args, attempts: [answer.id] });
    expect(result).toMatchObject({ title: "Wonderwall", artist: "Oasis" });
    expect(result?.lines).toHaveLength(6);
    const movie = await t.query(api.game.puzzle, { mode: "movies", date: today(), revealed: 1 });
    expect(movie?.lines).toEqual([]);
  });
});

describe("hints", () => {
  it("lists hint labels up front and gives each value only when asked", async () => {
    const { t } = await setup();
    const args = { mode: "movies" as const, date: today() };
    expect((await t.query(api.game.puzzle, { ...args, revealed: 1 }))?.hints).toEqual([
      "Studio",
      "Rok premiery",
      "Reżyseria",
    ]);
    expect(await t.query(api.game.hint, { ...args, index: 0 })).toEqual({ label: "Studio", value: "Warner Bros." });
    expect(await t.query(api.game.hint, { ...args, index: 1 })).toEqual({ label: "Rok premiery", value: "1999" });
    expect(await t.query(api.game.hint, { ...args, index: 3 })).toBeNull();
    expect(await t.query(api.game.hint, { ...args, date: "2999-01-01", index: 0 })).toBeNull();
  });

  it("ends music hints with the artist", async () => {
    const { t } = await setup();
    const args = { mode: "music" as const, date: today() };
    expect(await t.query(api.game.hint, { ...args, index: 2 })).toEqual({ label: "Wykonawca", value: "Oasis" });
  });
});
