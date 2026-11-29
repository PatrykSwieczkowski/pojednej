import { describe, expect, it, vi } from "vitest";
import { appToStock, findSteamGame, steamYear } from "./steam";
import { mergeStock, simplify } from "./stock";

function reply(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
}

const shot = (name: string) => ({
  path_thumbnail: `https://shared.akamai.steamstatic.com/thumb/${name}.jpg`,
  path_full: `https://shared.akamai.steamstatic.com/full/${name}.jpg`,
});

const witcher = {
  type: "game",
  name: "The Witcher 3: Wild Hunt",
  release_date: { date: "18 May, 2015" },
  developers: ["CD PROJEKT RED"],
  genres: [{ description: "RPG" }, { description: "Adventure" }, { description: "Action" }],
  screenshots: [
    shot("a"),
    shot("b"),
    { path_thumbnail: "https://evil.test/x.jpg", path_full: "https://evil.test/x.jpg" },
  ],
};

function steam(apps: Record<number, unknown>, items: { id: number; name: string; type?: string }[], poster = true) {
  return vi.fn((url: string, init?: RequestInit) => {
    if (init?.method === "HEAD") return Promise.resolve(new Response(null, { status: poster ? 200 : 404 }));
    if (url.includes("storesearch")) return reply({ items: items.map((item) => ({ type: "app", ...item })) });
    const id = Number(new URL(url).searchParams.get("appids"));
    return reply({ [id]: apps[id] ? { success: true, data: apps[id] } : { success: false } });
  });
}

describe("steam", () => {
  it("reads the year from Steam dates and turns an app into gameplay screenshots", () => {
    expect(steamYear("18 May, 2015")).toBe(2015);
    expect(steamYear("Coming soon")).toBeNull();
    expect(steamYear(undefined)).toBeNull();
    expect(appToStock(292030, witcher, "https://shared.akamai.steamstatic.com/p.jpg")).toEqual({
      title: "The Witcher 3: Wild Hunt",
      year: 2015,
      details: ["CD PROJEKT RED", "RPG, Adventure"],
      clues: { studio: "CD PROJEKT RED", genre: "RPG, Adventure" },
      poster: "https://shared.akamai.steamstatic.com/p.jpg",
      stills: [
        { thumb: shot("a").path_thumbnail, full: shot("a").path_full },
        { thumb: shot("b").path_thumbnail, full: shot("b").path_full },
      ],
    });
    expect(appToStock(1, {}, null)).toEqual({
      title: "",
      year: null,
      details: [],
      clues: {},
      poster: null,
      stills: [],
    });
  });

  it("skips soundtracks and other releases, prefers the exact title and checks the year", async () => {
    const fetcher = steam(
      { 1: { ...witcher, type: "game", release_date: { date: "1 Jan, 2024" } }, 2: witcher, 4: { type: "dlc" } },
      [
        { id: 3, name: "The Witcher 3: Wild Hunt Soundtrack" },
        { id: 4, name: "The Witcher 3: Wild Hunt Bonus" },
        { id: 1, name: "The Witcher 3: Wild Hunt — Remastered" },
        { id: 2, name: "The Witcher 3: Wild Hunt" },
        { id: 5, name: "Gwent", type: "sub" },
      ],
    );
    const game = await findSteamGame(
      { title: "Wiedźmin 3", originalTitle: "The Witcher 3: Wild Hunt", year: 2015 },
      fetcher as never,
    );
    expect(game?.title).toBe("The Witcher 3: Wild Hunt");
    expect(game?.poster).toBe(
      "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2/library_600x900.jpg",
    );
    const details = fetcher.mock.calls.map(([url]) => url).filter((url) => url.includes("appdetails"));
    expect(details.map((url) => new URL(url).searchParams.get("appids"))).toEqual(["2"]);
  });

  it("falls back to the Polish title, rejects distant years and handles missing posters and errors", async () => {
    const fetcher = steam({ 9: { ...witcher, name: "Wiedźmin 3" } }, [{ id: 9, name: "Wiedźmin 3" }], false);
    const game = await findSteamGame({ title: "Wiedźmin 3", originalTitle: "Witcher Three" }, fetcher as never);
    expect(game?.poster).toBeNull();
    expect(await findSteamGame({ title: "Wiedźmin 3", year: 1990 }, fetcher as never)).toBeNull();
    expect(await findSteamGame({ title: " " }, fetcher as never)).toBeNull();
    const offline = vi.fn((url: string, init?: RequestInit) =>
      init?.method === "HEAD" ? Promise.reject(new Error("offline")) : fetcher(url, init),
    );
    expect((await findSteamGame({ title: "Wiedźmin 3" }, offline as never))?.poster).toBeNull();
    await expect(findSteamGame({ title: "A" }, (() => reply({}, 503)) as never)).rejects.toThrow("błędem 503");
  });
});

describe("stock helpers", () => {
  it("simplifies titles and merges two sources without duplicates", () => {
    expect(simplify("Wiedźmin 3: Dziki Gon!")).toBe("wiedzmin 3 dziki gon");
    const a = {
      title: "A",
      year: null,
      details: [],
      clues: { studio: "IGDB studio" },
      poster: null,
      stills: [{ thumb: "t1", full: "f1" }],
    };
    const b = {
      title: "B",
      year: 2015,
      details: ["Steam"],
      clues: { studio: "Steam studio", genre: "RPG" },
      poster: "p",
      stills: [
        { thumb: "t1", full: "f1" },
        { thumb: "t2", full: "f2" },
      ],
    };
    expect(mergeStock(a, b)).toEqual({
      title: "A",
      year: 2015,
      details: ["Steam"],
      clues: { studio: "IGDB studio", genre: "RPG" },
      poster: "p",
      stills: [
        { thumb: "t1", full: "f1" },
        { thumb: "t2", full: "f2" },
      ],
    });
    expect(mergeStock(null, b)).toBe(b);
    expect(mergeStock(a, null)).toBe(a);
    expect(mergeStock({ ...a, details: ["IGDB"], year: 2014, poster: "q" }, b, 1)).toMatchObject({
      details: ["IGDB"],
      year: 2014,
      poster: "q",
      stills: [{ thumb: "t1", full: "f1" }],
    });
  });
});
