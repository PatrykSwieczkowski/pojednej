import { describe, expect, it, vi } from "vitest";
import { combineGameSources } from "./games";
import { findRawgGame, rawgThumb, rawgToStock } from "./rawg";
import type { StockMatch } from "./stock";

function reply(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
}

const shot = (name: string) => `https://media.rawg.io/media/screenshots/${name}.jpg`;

function rawg(games: { id: number; name: string; released?: string }[], screens: Record<number, string[]> = {}) {
  return vi.fn((url: string) => {
    const address = new URL(url);
    expect(address.searchParams.get("key")).toBe("k");
    const parts = address.pathname.split("/").filter(Boolean);
    if (parts.length === 2) return reply({ results: games });
    const id = Number(parts[2]);
    if (parts[3] === "screenshots") return reply({ results: (screens[id] ?? []).map((image) => ({ image })) });
    return reply({
      developers: [{ name: "CD PROJEKT RED" }],
      genres: [{ name: "Action" }, { name: "RPG" }, { name: "Indie" }],
    });
  });
}

describe("rawg", () => {
  it("builds small previews only for RAWG images", () => {
    expect(rawgThumb(shot("a"))).toBe("https://media.rawg.io/media/resize/640/-/screenshots/a.jpg");
    expect(rawgThumb("https://evil.test/a.jpg")).toBeNull();
  });

  it("turns a game into screenshots, studio and genres", () => {
    expect(
      rawgToStock(
        { id: 1, name: "Witcher", released: "2015-05-18", developers: [{ name: "CDPR" }], genres: [{ name: "RPG" }] },
        [shot("a"), shot("a"), "https://evil.test/x.jpg"],
      ),
    ).toEqual({
      title: "Witcher",
      year: 2015,
      details: ["CDPR", "RPG"],
      clues: { studio: "CDPR", genre: "RPG" },
      poster: null,
      stills: [{ thumb: rawgThumb(shot("a")), full: shot("a") }],
    });
    expect(rawgToStock({ id: 2 }, [])).toEqual({
      title: "",
      year: null,
      details: [],
      clues: {},
      poster: null,
      stills: [],
    });
  });

  it("picks the exact title with a matching year over expansions and remasters", async () => {
    const fetcher = rawg(
      [
        { id: 43050, name: "The Witcher 3: Wild Hunt – Hearts of Stone", released: "2015-10-13" },
        { id: 1020263, name: "The Witcher 3: Wild Hunt — Remastered", released: "2026-09-29" },
        { id: 3328, name: "The Witcher 3: Wild Hunt", released: "2015-05-18" },
      ],
      { 3328: [shot("a"), shot("b")] },
    );
    const game = await findRawgGame(
      "k",
      { title: "Wiedźmin 3", originalTitle: "The Witcher 3: Wild Hunt", year: 2015 },
      fetcher as never,
    );
    expect(game).toMatchObject({
      title: "The Witcher 3: Wild Hunt",
      clues: { studio: "CD PROJEKT RED", genre: "Action, RPG" },
    });
    expect(game?.stills).toHaveLength(2);
  });

  it("skips soundtracks and expansions even without a year", async () => {
    const fetcher = rawg(
      [
        { id: 1, name: "The Witcher 3: Wild Hunt Soundtrack" },
        { id: 2, name: "The Witcher 3: Wild Hunt – Hearts of Stone" },
        { id: 3, name: "Wiedźmin 3", released: "2015-05-18" },
      ],
      { 3: [shot("a")] },
    );
    expect((await findRawgGame("k", { title: "Wiedźmin 3" }, fetcher as never))?.title).toBe("Wiedźmin 3");
  });

  it("falls back to the Polish title, skips distant years and explains errors", async () => {
    const fetcher = rawg([{ id: 7, name: "Wiedźmin", released: "2007-10-26" }], { 7: [shot("c")] });
    expect((await findRawgGame("k", { title: "Wiedźmin", originalTitle: "Witcher" }, fetcher as never))?.title).toBe(
      "Wiedźmin",
    );
    expect(await findRawgGame("k", { title: "Wiedźmin", year: 2020 }, fetcher as never)).toBeNull();
    expect(await findRawgGame("k", { title: " " }, fetcher as never)).toBeNull();
    await expect(findRawgGame("k", { title: "A" }, (() => reply({}, 401)) as never)).rejects.toThrow("RAWG_API_KEY");
    await expect(findRawgGame("k", { title: "A" }, (() => reply({}, 500)) as never)).rejects.toThrow("błędem 500");
  });
});

describe("combineGameSources", () => {
  const match = (name: string, extra: Partial<StockMatch> = {}): StockMatch => ({
    title: name,
    year: null,
    details: [],
    clues: {},
    poster: null,
    stills: [{ thumb: `${name}-t`, full: `${name}-f` }],
    ...extra,
  });
  const ok = (value: StockMatch | null) => ({ status: "fulfilled" as const, value });
  const fail = (reason: Error) => ({ status: "rejected" as const, reason });

  it("takes details from IGDB first and puts Steam, then RAWG, then IGDB screenshots", () => {
    const result = combineGameSources({
      igdb: ok(match("igdb", { clues: { studio: "IGDB" } })),
      steam: ok(match("steam", { clues: { studio: "Steam", genre: "RPG" }, poster: "p" })),
      rawg: ok(match("rawg")),
    });
    expect(result?.title).toBe("igdb");
    expect(result?.clues).toEqual({ studio: "IGDB", genre: "RPG" });
    expect(result?.poster).toBe("p");
    expect(result?.stills.map((still) => still.full)).toEqual(["steam-f", "rawg-f", "igdb-f"]);
  });

  it("works with one source and reports errors only when nothing was found", () => {
    expect(combineGameSources({ igdb: fail(new Error("IGDB")), steam: ok(null), rawg: ok(match("rawg")) })?.title).toBe(
      "rawg",
    );
    expect(combineGameSources({ igdb: ok(null), steam: ok(null), rawg: ok(null) })).toBeNull();
    expect(() =>
      combineGameSources({ igdb: ok(null), steam: fail(new Error("Steam padł")), rawg: fail(new Error("RAWG")) }),
    ).toThrow("Steam padł");
  });
});
